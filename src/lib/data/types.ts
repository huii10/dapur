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
  grams: number
  days: number
  category: 'Vegetables' | 'Protein' | 'Pantry'
  icon: string | null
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
