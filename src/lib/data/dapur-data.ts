import { requireUser } from '@/lib/auth/server'
import { createClient } from '@/lib/supabase/server'

import { mapDapurData } from './mappers'
import type { Preferences, PantryItem, ChefCard } from './types'

export type DapurData = {
  userName: string
  preferences: Preferences
  pantry: PantryItem[]
  chefCards: ChefCard[]
  feedCards: ChefCard[]
}

export async function getDapurData(): Promise<DapurData> {
  const user = await requireUser()

  const supabase = await createClient()

  const [preferencesResult, pantryResult, chefCardsResult, feedResult] = await Promise.all([
    supabase.from('preferences').select('*').maybeSingle(),

    supabase.from('pantry_items').select('*, ingredient:ingredients!pantry_items_ingredient_id_fkey(canonical_name,local_name,scientific_name,image_path,image_status)'),

    supabase.from('chef_cards').select('*').eq('user_id', user.id).eq('shared', false),

    supabase.from('chef_cards').select('*').neq('user_id', user.id).eq('shared', true),
  ])

  if (preferencesResult.error) throw preferencesResult.error
  if (pantryResult.error) throw pantryResult.error
  if (chefCardsResult.error) throw chefCardsResult.error
  if (feedResult.error) throw feedResult.error

  return {
    ...mapDapurData({
      preferences: preferencesResult.data,
      pantry: pantryResult.data ?? [],
      chefCards: chefCardsResult.data ?? [],
      feedCards: feedResult.data ?? [],
    }),
    userName: typeof user.user_metadata?.name === 'string' ? user.user_metadata.name.trim() : '',
  }
}
