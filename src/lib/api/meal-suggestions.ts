
import type { Meal, PantryItem, Preferences } from "@/lib/data/types"

// Get Meal Suggestions from AI API
export async function findMealSuggestions(
  selected: PantryItem[],
  staples: string[],
  preferences: Preferences,
  pantry: PantryItem[],
): Promise<Meal[]> {
  if (!selected.length) return []

  try {
    const response = await fetch('/api/ilmu-ai/suggest-meals', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        selected: selected.map(item => item.id),
        staples,
        preferences,
        pantry,
      }),
    })

    const data = await response.json()

    if (!response.ok) {
      throw new Error(data.error || 'Failed to generate meals')
    }

    if (!Array.isArray(data.meals)) {
      throw new Error('Invalid meal suggestions response')
    }

    return data.meals as Meal[]
  } catch (error) {
    console.error('findMealSuggestions error:', error)

    throw new Error(
      error instanceof Error
        ? error.message
        : 'Unable to generate meal suggestions. Please try again.',
    )
  }
}