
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
    headers: Object.fromEntries(request.headers.entries()),
  })

  try {
    const formStart = performance.now()

    const formData = await request.formData()

    debugTime(requestId, 'FORM_DATA_PARSED', formStart)

    debugLog(requestId, 'FORM_DATA_INPUT', {
      keys: [...formData.keys()],
      entries: [...formData.entries()].map(([key, value]) => ({
        key,
        value: value instanceof File
          ? {
              name: value.name,
              type: value.type,
              size: value.size,
            }
          : value,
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
      name: file.name,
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
      fileName: file.name,
      fileType: file.type,
      fileSize: file.size,
    })

    const text = await extractReceiptText(file)

    debugTime(requestId, 'OCR_COMPLETED', ocrStart)
    debugLog(requestId, 'OCR_OUTPUT', text)

    // Ingredient extraction
    const ingredientStart = performance.now()

    debugLog(requestId, 'INGREDIENT_EXTRACTION_INPUT', text)

    const items = await extractReceiptIngredients(text)

    debugTime(
      requestId,
      'INGREDIENT_EXTRACTION_COMPLETED',
      ingredientStart,
    )

    debugLog(requestId, 'INGREDIENT_EXTRACTION_OUTPUT', items)

    // Final response
    const responseBody = {
      text,
      items,
      requestId,
    }

    debugLog(requestId, 'FINAL_RESPONSE', responseBody)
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
