import { extractReceiptIngredients } from '@/lib/agent'
import { createClient } from '@/lib/supabase/server'
import type { ReceiptIngredient } from '@/lib/data/types'
import { debugError, debugLog, debugTime } from '@/lib/debug'
import { randomUUID } from 'crypto'
import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'

export const runtime = 'nodejs'

const MatchReceiptSchema = z.object({
  text: z.string().trim().min(1).max(12000),
})

export async function POST(request: NextRequest) {
  const requestId = randomUUID()
  const start = performance.now()

  try {
    const supabase = await createClient()
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError || !authData.user) {
      return NextResponse.json({ error: 'Sign in to match receipt groceries.', requestId }, { status: 401 })
    }

    const parsed = MatchReceiptSchema.safeParse(await request.json())
    if (!parsed.success) {
      return NextResponse.json({ error: 'Receipt text must be between 1 and 12,000 characters.', requestId }, { status: 400 })
    }

    const { data: categories, error: categoriesError } = await supabase
      .from('categories')
      .select('id,name')
      .order('name')
    if (categoriesError) throw categoriesError
    if (!categories?.length) throw new Error('No grocery categories are configured')

    debugLog(requestId, 'RECEIPT_MATCH_REQUESTED', { characterCount: parsed.data.text.length })
    const agentStart = performance.now()
    const extractedItems = await extractReceiptIngredients(parsed.data.text, categories)
    debugTime(requestId, 'RECEIPT_MATCH_AGENT_COMPLETED', agentStart)

    const items: ReceiptIngredient[] = await Promise.all(extractedItems.map(async (item) => {
      const { data: ingredient, error } = await supabase.rpc('resolve_ingredient', {
        p_canonical_name: item.name,
        p_local_name: item.localName || null,
        p_scientific_name: item.scientificName,
        p_product_identity: item.ingredientKind === 'packaged_product'
          ? item.productIdentity ?? item.name
          : null,
        p_kind: item.ingredientKind,
        p_category_id: item.categoryId,
        p_aliases: item.aliases,
      })
      if (error || !ingredient) throw error ?? new Error('Ingredient matching failed')
      const category = categories.find((candidate) => candidate.id === ingredient.category_id)
      if (!category) throw new Error('Ingredient category is unavailable')
      return {
        ...item,
        id: randomUUID(),
        ingredientId: ingredient.id,
        categoryId: ingredient.category_id,
        category,
        name: ingredient.canonical_name,
        localName: ingredient.local_name ?? item.localName,
        scientificName: ingredient.scientific_name,
        icon: null,
      }
    }))

    debugLog(requestId, 'RECEIPT_MATCH_COMPLETED', { itemCount: items.length })
    debugTime(requestId, 'TOTAL_REQUEST_TIME', start)
    return NextResponse.json({ items, requestId })
  } catch (error) {
    debugError(requestId, 'RECEIPT_MATCH_FAILED', error)
    return NextResponse.json({ error: 'Unable to match receipt groceries. Please try again.', requestId }, { status: 500 })
  }
}
