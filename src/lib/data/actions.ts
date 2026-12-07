'use server'

import { requireUser } from '@/lib/auth/server'
import { createClient } from '@/lib/supabase/server'

import type {
  Preferences,
  PantryItem,
  Meal,
  ChefCard,
  ReceiptIngredient,
} from './types'
import { mapChefCard, mapPantryItem } from './mappers'
import { z } from 'zod'

const createPantryItemSchema = z.object({
  name: z.string().trim().min(1).max(40),
  localName: z.string().trim().min(1).max(60),
  grams: z.number().int().min(1).max(10_000),
  days: z.number().int().min(0).max(365),
  category: z.object({ id: z.string().uuid(), name: z.string().min(1).max(60) }),
  icon: z.enum([
    'tomato.webp',
    'tofu.webp',
    'mushroom.webp',
    'kangkung.webp',
    'eggs.webp',
    'chicken.webp',
    'carrot.webp',
    'cabbage.webp',
  ]).nullable(),
})

const editPantryItemSchema = z.object({
  grams: z.number().int().min(0).max(10_000),
  days: z.number().int().min(0).max(365),
  category: z.object({ id: z.string().uuid(), name: z.string().trim().min(1).max(60) }),
}).strict()

async function getSupabase() {
  await requireUser()
  return createClient()
}

export async function resetDemoData() {
  const supabase = await getSupabase()

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Unauthorized')

  const { data, error } = await supabase.rpc(
    'seed_user_data',
    {
      p_user_id: userData.user.id,
    }
  )

  if (error) throw error
}
// ─── Pantry ───────────────────────────────

// Create a pantry item
export async function createPantryItem(data: Omit<PantryItem, 'id'>) {
  const parsed = createPantryItemSchema.safeParse(data)
  if (!parsed.success) throw new Error('Please check the ingredient details and image.')

  const supabase = await getSupabase()

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Unauthorized')

  const { data: ingredient, error: ingredientError } = await supabase.rpc('resolve_ingredient', {
    p_canonical_name: parsed.data.name,
    p_local_name: parsed.data.localName,
    p_scientific_name: null,
    p_product_identity: null,
    p_kind: 'biological',
    p_category_id: parsed.data.category.id,
    p_aliases: [],
  })
  if (ingredientError || !ingredient) throw ingredientError ?? new Error('Could not link ingredient')

  const { data: item, error } = await supabase
    .from('pantry_items')
    .insert({
      user_id: userData.user.id,
      name: parsed.data.name,
      local_name: parsed.data.localName,
      grams: parsed.data.grams,
      days: parsed.data.days,
      category_id: parsed.data.category.id,
      icon: parsed.data.icon,
      ingredient_id: ingredient.id,
    })
    .select('*, category:categories!pantry_items_category_id_fkey(id,name)')
    .single()

  if (error) throw error

  return mapPantryItem(item)
}

function toPantryItemUpdate(data: Partial<Omit<PantryItem, 'id'>>) {
  return {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.localName !== undefined && { local_name: data.localName }),
    ...(data.grams !== undefined && { grams: data.grams }),
    ...(data.days !== undefined && { days: data.days }),
    ...(data.category !== undefined && { category_id: data.category.id }),
    ...(data.icon !== undefined && { icon: data.icon }),
    updated_at: new Date().toISOString(),
  }
}

export async function updatePantryItem(
  id: string,
  data: Pick<PantryItem, 'grams' | 'days' | 'category'>,
): Promise<{ ok: true; item: PantryItem } | { ok: false; error: string }> {
  const idResult = z.string().uuid().safeParse(id)
  const parsed = editPantryItemSchema.safeParse(data)
  if (!idResult.success || !parsed.success) {
    return { ok: false, error: 'Check the quantity, use-by days, and category.' }
  }

  try {
    const supabase = await getSupabase()
    const { data: item, error } = await supabase
      .from('pantry_items')
      .update(toPantryItemUpdate(parsed.data))
      .eq('id', idResult.data)
      .select('*, category:categories!pantry_items_category_id_fkey(id,name)')
      .maybeSingle()

    if (error) return { ok: false, error: 'Could not update this pantry item.' }
    if (!item) return { ok: false, error: 'Pantry item not found or access denied.' }
    return { ok: true, item: mapPantryItem(item) }
  } catch {
    return { ok: false, error: 'Could not update this pantry item.' }
  }
}

export async function deletePantryItem(
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = z.string().uuid().safeParse(id)
  if (!parsed.success) return { ok: false, error: 'Invalid pantry item.' }

  try {
    const supabase = await getSupabase()
    const { data, error } = await supabase
      .from('pantry_items')
      .delete()
      .eq('id', parsed.data)
      .select('id')
      .maybeSingle()

    if (error) return { ok: false, error: 'Could not remove this pantry item.' }
    if (!data) return { ok: false, error: 'Pantry item not found or access denied.' }
    return { ok: true }
  } catch {
    return { ok: false, error: 'Could not remove this pantry item.' }
  }
}

export async function updatePantryItems(
  items: (Pick<PantryItem, 'id'> & Partial<Omit<PantryItem, 'id'>>)[],
) {
  if (!items.length) return

  const supabase = await getSupabase()

  const { error } = await supabase.rpc('update_pantry_items', {
    items: items.map(item => ({
      id: item.id,
      ...toPantryItemUpdate(item),
    })),
  })

  if (error) throw error
}

export async function stockReceiptItems(
  items: ReceiptIngredient[]
): Promise<PantryItem[]> {
  if (!items.length) return []

  const receiptItemsSchema = z.array(z.object({
    id: z.string().uuid(),
    ingredientId: z.string().uuid(),
    name: z.string().trim().min(1).max(100),
    localName: z.string().trim().max(100),
    scientificName: z.string().trim().max(160).nullable(),
    originalDescription: z.string().trim().min(1).max(200),
    quantityDescription: z.string().trim().max(80).nullable(),
    ingredientKind: z.enum(['biological', 'packaged_product']),
    productIdentity: z.string().trim().max(160).nullable(),
    aliases: z.array(z.object({ name: z.string().trim().min(1).max(100), language: z.string().trim().min(2).max(12) })).max(15),
    grams: z.number().int().min(0).max(10_000),
    days: z.number().int().min(0).max(365),
    category: z.object({ id: z.string().uuid(), name: z.string().min(1).max(60) }),
    categoryId: z.string().uuid(),
    icon: z.enum(['tomato.webp','tofu.webp','mushroom.webp','kangkung.webp','eggs.webp','chicken.webp','carrot.webp','cabbage.webp']).nullable(),
  })).max(50)
  const parsed = receiptItemsSchema.safeParse(items)
  if (!parsed.success) throw new Error('Receipt items have invalid ingredient details.')

  const supabase = await getSupabase()

  const { data, error } = await supabase.rpc(
    'stock_receipt_items',
    {
      items: parsed.data.map(item => ({
        name: item.name,
        localName: item.localName,
        ingredientId: item.ingredientId,
        originalDescription: item.originalDescription,
        quantityDescription: item.quantityDescription,
        grams: item.grams,
        days: item.days,
        categoryId: item.categoryId,
        icon: item.icon ?? null,
      })),
    }
  )

  if (error) {
    console.error('Stock receipt items failed:', error)
    throw error
  }

  if (!data?.length) return []
  const categoryIds = [...new Set(data.map((row: any) => row.category_id))]
  const { data: categories, error: categoriesError } = await supabase
    .from('categories')
    .select('id,name')
    .in('id', categoryIds)
  if (categoriesError) throw categoriesError
  const categoryById = new Map((categories ?? []).map((item) => [item.id, item]))
  return data.map((row: any) => mapPantryItem({ ...row, category: categoryById.get(row.category_id) }))
}

// ─── Preferences ─────────────────────────

function toPreferenceUpdate(data: Partial<Omit<Preferences, 'id'>>) {
  return {
    ...(data.servings !== undefined && { servings: data.servings }),
    ...(data.time !== undefined && { time: data.time }),
    ...(data.spice !== undefined && { spice: data.spice }),
    ...(data.equipment !== undefined && { equipment: data.equipment }),
    updated_at: new Date().toISOString(),
  }
}

export async function updatePreferences(
  preferences: Partial<Omit<Preferences, 'id'>>
) {
  const supabase = await getSupabase()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()
  if (authError || !user) {
    throw new Error('Unauthorized')
  }

  const { data, error } = await supabase
    .from('preferences')
    .upsert(
      {
        user_id: user.id,
        ...toPreferenceUpdate(preferences),
      },
      {
        onConflict: 'user_id',
      }
    )
    .select()
    .single()

  if (error) {
    console.error('Update preferences failed:', error)
    throw error
  }

  return data as Preferences
}

// ─── Chef Cards ──────────────────────────

export async function createChefCard(data: Omit<ChefCard, 'id'>) {
  const supabase = await getSupabase()

  const { data: userData, error: userError } = await supabase.auth.getUser()
  if (userError) throw userError
  if (!userData.user) throw new Error('Unauthorized')

  const { data: item, error } = await supabase
    .from('chef_cards')
    .insert({
      user_id: userData.user.id,
      meal_json: data.meal,
      note: data.note,
      shared: data.shared,
      date: data.date,
      chef: data.chef,
    })
    .select('*')
    .single()

  if (error) throw error

  return mapChefCard(item)
}

function toChefCardUpdate(data: Partial<Omit<ChefCard, 'id'>>) {
  return {
    ...(data.meal !== undefined && { meal: data.meal }),
    ...(data.note !== undefined && { note: data.note }),
    ...(data.shared !== undefined && { shared: data.shared }),
    ...(data.date !== undefined && { date: data.date }),
    ...(data.chef !== undefined && { chef: data.chef }),
    updated_at: new Date().toISOString(),
  }
}

export async function updateChefCard(
  id: string,
  data: Partial<Omit<ChefCard, 'id'>>,
) {
  const supabase = await getSupabase()

  const { data: item, error } = await supabase
    .from('chef_cards')
    .update({
      ...toChefCardUpdate(data),
    })
    .eq('id', id)
    .select('*')
    .maybeSingle();

  if (error) throw error

  if (!item) {
    throw new Error('Chef Card not found or access denied');
  }

  return mapChefCard(item);
}

export async function getChefCardsFeed(): Promise<ChefCard[]> {
  const supabase = await getSupabase()

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser()

  if (authError || !user) {
    throw new Error('Unauthorized')
  }

  const { data, error } = await supabase
    .from('chef_cards')
    .select('*')
    .eq('shared', true)
    .neq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(30)

  if (error) {
    console.error('Fetch shared chef cards failed:', error)
    throw error
  }

  return (data ?? []).map(mapChefCard)
}
