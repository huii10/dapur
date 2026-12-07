
import { updatePantryItems } from '@/lib/data/actions'
import type { Meal, MealUse, PantryItem } from "@/lib/data/types"

export type MealIngredientStatus = {
  key: string
  name: string
  icon: string | null
  required: number
  available: number
  missing: number
}

function ingredientKey(item: MealUse) {
  const heroIcons = [
    'cabbage',
    'tofu',
    'kangkung',
    'eggs',
    'chicken',
    'tomato',
    'carrot',
    'mushroom',
  ]

  return item.icon && heroIcons.includes(item.icon)
    ? item.icon
    : item.name.trim().toLowerCase()
}

// Compare meal requirements against pantry quantities
export function getMealAvailability(meal: Meal, pantry: PantryItem[]) {
  const requirements = new Map<string, MealIngredientStatus>()

  for (const use of meal.uses) {
    const key = ingredientKey(use)
    const existing = requirements.get(key)

    if (existing) {
      existing.required += use.grams
    } else {
      requirements.set(key, {
        key,
        name: use.name,
        icon: use.icon,
        required: use.grams,
        available: 0,
        missing: 0,
      })
    }
  }

  for (const item of pantry) {
    const requirement = requirements.get(ingredientKey(item))

    if (requirement) {
      requirement.available += Math.max(0, item.grams)
    }
  }

  const ingredients = [...requirements.values()].map(item => ({
    ...item,
    missing: Math.max(0, item.required - item.available),
  }))

  const missing = ingredients.filter(item => item.missing > 0)

  return {
    ingredients,
    missing,
    ready: missing.length === 0,
  }
}

export function calculateMealConsumption(
  meal: Meal,
  pantry: PantryItem[],
) {
  const mealAvailability = getMealAvailability(meal, pantry)

  if (!mealAvailability.ready) {
    throw new Error('Not enough ingredients available')
  }

  const remaining = new Map(
    mealAvailability.ingredients.map(item => [
      item.key,
      item.required,
    ]),
  )

  const quantities = new Map<string, number>()
  let rescued = 0

  // Prioritise ingredients expiring soon
  for (const item of [...pantry].sort((a, b) => a.days - b.days)) {
    const key = ingredientKey(item)

    const used = Math.min(
      Math.max(0, item.grams),
      remaining.get(key) ?? 0,
    )

    quantities.set(item.id, Math.max(0, item.grams - used))

    remaining.set(
      key,
      Math.max(0, (remaining.get(key) ?? 0) - used),
    )

    if (item.days <= 2) {
      rescued += used
    }
  }

  return {
    pantry: pantry.map(item => ({
      ...item,
      grams: quantities.get(item.id) ?? item.grams,
    })),
    rescued,
  } as {pantry: PantryItem[], rescued: number}
}

// Consume remaining pantry quantities, prioritising ingredients expiring soon
export async function consumeMealIngredients(
  meal: Meal,
  pantry: PantryItem[],
) {
  const result = calculateMealConsumption(meal, pantry)

  // Only update items whose quantities actually changed
  const updates = result.pantry
    .filter(item => {
      const original = pantry.find(p => p.id === item.id)
      return original && original.grams !== item.grams
    })
    .map(item => ({
      id: item.id,
      grams: item.grams,
    }))

  // Atomic batch update through PostgreSQL RPC
  await updatePantryItems(updates)

  return result
}
