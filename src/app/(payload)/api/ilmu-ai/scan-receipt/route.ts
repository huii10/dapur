
import { NextRequest, NextResponse } from 'next/server'
import {
  extractReceiptText,
  extractReceiptIngredients,
} from '@/lib/agent'
import {
  debugLog,
  debugError,
  debugTime,
} from '@/lib/debug'
import { randomUUID } from 'crypto'
import { createClient } from '@/lib/supabase/server'

const MAX_FILE_SIZE = 10 * 1024 * 1024

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
]

export async function POST(request: NextRequest) {
  const requestId = randomUUID()
  const start = performance.now()

  debugLog(requestId, 'REQUEST_RECEIVED', {
    method: request.method,
    url: request.url,
    headers: Object.fromEntries([...request.headers.entries()].filter(([name]) => !['authorization', 'cookie', 'set-cookie'].includes(name.toLowerCase()))),
  })

  try {
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) {
      return NextResponse.json({ error: 'Sign in to scan a receipt.', requestId }, { status: 401 })
    }

    const formStart = performance.now()

    const formData = await request.formData()

    debugTime(requestId, 'FORM_DATA_PARSED', formStart)

    debugLog(requestId, 'FORM_DATA_INPUT', {
      keys: [...formData.keys()],
      entries: [...formData.entries()].map(([key, value]) => ({
        key,
        value: value instanceof File
          ? {
              type: value.type,
              size: value.size,
            }
          : typeof value,
      })),
    })

    const file = formData.get('file')

    if (!(file instanceof File)) {
      debugLog(requestId, 'FILE_VALIDATION_FAILED', {
        reason: 'No receipt image provided',
      })

      return NextResponse.json(
        { error: 'No receipt image provided.', requestId },
        { status: 400 },
      )
    }

    debugLog(requestId, 'FILE_RECEIVED', {
      type: file.type,
      size: file.size,
    })

    if (
      !ALLOWED_TYPES.includes(file.type) ||
      file.size === 0 ||
      file.size > MAX_FILE_SIZE
    ) {
      debugLog(requestId, 'FILE_VALIDATION_FAILED', {
        typeAllowed: ALLOWED_TYPES.includes(file.type),
        empty: file.size === 0,
        exceedsLimit: file.size > MAX_FILE_SIZE,
      })

      return NextResponse.json(
        { error: 'Invalid image or file exceeds 10MB.', requestId },
        { status: 400 },
      )
    }

    // OCR
    const ocrStart = performance.now()

    debugLog(requestId, 'OCR_INPUT', {
      fileType: file.type,
      fileSize: file.size,
    })

    const text = await extractReceiptText(file)

    debugTime(requestId, 'OCR_COMPLETED', ocrStart)
    debugLog(requestId, 'OCR_OUTPUT', { characterCount: text.length })

    // Ingredient extraction
    const ingredientStart = performance.now()

    const extractedItems = await extractReceiptIngredients(text)
    const items = await Promise.all(extractedItems.map(async (item) => {
      const { data: ingredient, error } = await supabase.rpc('resolve_ingredient', {
        p_canonical_name: item.name,
        p_local_name: item.localName || null,
        p_scientific_name: item.scientificName,
        p_product_identity: item.ingredientKind === 'packaged_product'
          ? item.productIdentity ?? item.name
          : null,
        p_kind: item.ingredientKind,
        p_category: item.category,
        p_aliases: item.aliases,
      })
      if (error || !ingredient) throw error ?? new Error('Ingredient matching failed')
      return {
        ...item,
        id: randomUUID(),
        ingredientId: ingredient.id,
        name: ingredient.canonical_name,
        localName: ingredient.local_name ?? item.localName,
        scientificName: ingredient.scientific_name,
        icon: null,
      }
    }))

    debugTime(
      requestId,
      'INGREDIENT_EXTRACTION_COMPLETED',
      ingredientStart,
    )

    debugLog(requestId, 'INGREDIENT_EXTRACTION_OUTPUT', { itemCount: items.length })

    // Final response
    const responseBody = {
      text,
      items,
      requestId,
    }

    debugLog(requestId, 'FINAL_RESPONSE', { requestId, itemCount: items.length })
    debugTime(requestId, 'TOTAL_REQUEST_TIME', start)

    return NextResponse.json(responseBody)

  } catch (error) {
    debugError(requestId, 'REQUEST_FAILED', error)

    return NextResponse.json(
      {
        error: 'Unable to scan receipt. Please try again.',
        requestId,
      },
      { status: 500 },
    )
  }
}
