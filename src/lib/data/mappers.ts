import { defaultPreferences } from './default'

import type {
  Preferences,
  PantryItem,
  Meal,
  ChefCard,
  Category,
} from './types'


export function mapPreferences(row: any): Preferences {
  if (!row) return defaultPreferences

  return {
    servings: row.servings,
    time: row.time,
    spice: row.spice,
    equipment: row.equipment,
  }
}

export function mapPantryItem(row: any): PantryItem {
  return {
    id: row.id,
    name: row.ingredient?.canonical_name ?? row.name,
    localName: row.ingredient?.local_name ?? row.local_name,
    ingredientId: row.ingredient_id ?? null,
    scientificName: row.ingredient?.scientific_name ?? null,
    grams: row.grams,
    days: row.days,
    icon: row.ingredient_id
      ? `/ingredients/image/${row.ingredient_id}`
      : row.icon,
    category: row.category,
  }
}

export function mapMeal(row: any): Meal {
  return {
    id: row.id,
    title: row.title,
    malayTitle: row.malay_title,
    description: row.description,
    minutes: row.minutes,
    servings: row.servings,
    equipment: row.equipment,
    spice: row.spice,
    uses: (row.meal_uses ?? []).map((use: any) => ({
      id: use.id,
      name: use.name,
      grams: use.grams,
      icon: use.icon,
    })),
    staples: (row.meal_staples ?? []).map((item: any) => item.name),
    steps: (row.meal_steps ?? [])
      .sort((a: any, b: any) => a.step_order - b.step_order)
      .map((step: any) => ({
        title: step.title,
        instruction: step.instruction,
        seconds: step.seconds,
      })),
    swap: row.swap,
    rescued: row.rescued,
    savings: Number(row.savings),
  }
}

export function mapChefCard(row: any): ChefCard {
  return {
    id: row.id,
    meal: mapMeal(row.meal_json),
    note: row.note,
    shared: row.shared,
    date: row.date,
    chef: row.chef,
  }
}

export function mapDapurData(data: {
  preferences: any
  pantry: any[]
  categories: Category[]
  chefCards: any[]
  feedCards: any[]
}) {

  return {
    preferences: mapPreferences(data.preferences),
    pantry: data.pantry.map(mapPantryItem),
    categories: data.categories,
    chefCards: data.chefCards.map(mapChefCard),
    feedCards: data.feedCards.map(mapChefCard),
  }
}
