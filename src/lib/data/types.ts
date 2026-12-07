export type Preferences = {
  servings: number
  time: number
  spice: string
  equipment: string
}

export type PantryItem = {
  id: string
  name: string
  localName: string
  ingredientId?: string | null
  scientificName?: string | null
  grams: number
  days: number
  category: 'Vegetables' | 'Protein' | 'Pantry'
  icon: string | null
}

export type ReceiptIngredient = Omit<PantryItem, 'id'> & {
  id: string
  ingredientId: string
  originalDescription: string
  quantityDescription: string | null
  scientificName: string | null
  ingredientKind: 'biological' | 'packaged_product'
  productIdentity: string | null
  aliases: { name: string; language: string }[]
}

export type MealUse = { id: string; name: string; grams: number; icon: string | null }
export type MealPrepStep = { title: string; instruction: string; seconds: number }
export type Meal = {
  id: string
  title: string
  malayTitle: string
  description: string
  minutes: number
  servings: number
  equipment: string
  spice: string
  uses: MealUse[]
  staples: string[]
  steps: MealPrepStep[]
  swap: string
  rescued: number
  savings: number
}

export type ChefCard = {
  id: string
  meal: Meal
  note: string
  shared: boolean
  date: string
  chef: string
}
