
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
        pantry: pantry.map((item) => ({
          id: item.id,
          name: item.name,
          localName: item.localName ?? '',
          grams: Number.isFinite(item.grams) ? item.grams : 0,
          days: Number.isFinite(item.days) ? item.days : 0,
          category: item.category,
          // The suggestion endpoint accepts a string; image-less pantry items
          // are valid and do not need an image to generate meals.
          icon: item.icon ?? '',
        })),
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
    throw new Error(
      error instanceof Error
        ? error.message
        : 'Unable to generate meal suggestions. Please try again.',
    )
  }
}
