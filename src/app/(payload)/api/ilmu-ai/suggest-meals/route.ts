
import { generateMealFromIngredients } from '@/lib/agent'
import { z } from 'zod'
import { randomUUID } from 'crypto'
import {
  debugLog,
  debugError,
  debugTime,
} from '@/lib/debug'

const PreferencesSchema = z.object({
  servings: z.number().int().min(1).max(20),
  time: z.number().min(5).max(240),
  spice: z.string().min(1).max(40),
  equipment: z.string().min(1).max(40),
})

const PantryItemSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  localName: z.string().max(60),
  grams: z.number().nonnegative(),
  days: z.number(),
  category: z.object({ id: z.string().uuid(), name: z.string().min(1).max(60) }),
  icon: z.string(),
})

const SuggestMealsRequestSchema = z.object({
  selected: z.array(z.string().min(1)).min(1).max(15),
  staples: z.array(z.string().min(1)).max(30).default([]),
  preferences: PreferencesSchema,
  pantry: z.array(PantryItemSchema).max(50).default([]),
})

export async function POST(req: Request) {
  const requestId = randomUUID()
  const start = performance.now()

  debugLog(requestId, 'REQUEST_RECEIVED', {
    method: req.method,
    url: req.url,
    headers: Object.fromEntries(req.headers.entries()),
  })

  let rawBody: unknown

  try {
    rawBody = await req.json()

    debugLog(requestId, 'REQUEST_BODY', rawBody)

  } catch (error) {
    debugError(requestId, 'JSON_PARSING_FAILED', error)

    return Response.json(
      { error: 'Invalid JSON', requestId },
      { status: 400 },
    )
  }

  // Validation
  const parsed = SuggestMealsRequestSchema.safeParse(rawBody)

  if (!parsed.success) {
    debugLog(requestId, 'VALIDATION_FAILED', {
      issues: parsed.error.issues,
      flattened: z.flattenError(parsed.error),
      originalInput: rawBody,
    })

    return Response.json(
      {
        error: 'Invalid request payload',
        issues: z.flattenError(parsed.error),
        requestId,
      },
      { status: 400 },
    )
  }

  debugLog(requestId, 'VALIDATION_PASSED', parsed.data)

  const {
    selected,
    staples,
    preferences,
    pantry,
  } = parsed.data

  // Resolve ingredients
  debugLog(requestId, 'PANTRY_RESOLUTION_INPUT', {
    selected,
    pantry,
  })

  const selectedItems: string[] = selected
    .map((value) =>
      pantry.find(
        (item) => item.id === value || item.name === value,
      )?.name,
    )
    .filter((name): name is string => Boolean(name))

  debugLog(requestId, 'PANTRY_RESOLUTION_OUTPUT', {
    selectedItems,
    unresolved: selected.filter(
      (value) =>
        !pantry.some(
          (item) => item.id === value || item.name === value,
        ),
    ),
  })

  if (selectedItems.length === 0) {
    return Response.json(
      {
        error: 'No valid selected ingredients found in pantry',
        requestId,
      },
      { status: 400 },
    )
  }

  try {
    const batch = Date.now().toString()

    // AI generation input
    const generationInput = {
      selectedItems,
      staples,
      preferences,
      pantry,
      batch,
    }

    debugLog(requestId, 'AI_GENERATION_INPUT', generationInput)

    const generationStart = performance.now()

    const suggestedMeals = await generateMealFromIngredients(
      selectedItems,
      staples,
      preferences,
      pantry,
      batch,
    )

    debugTime(
      requestId,
      'AI_GENERATION_COMPLETED',
      generationStart,
    )

    // AI generation output
    debugLog(requestId, 'AI_GENERATION_OUTPUT', suggestedMeals)

    const responseBody = {
      meals: suggestedMeals,
      batch,
      requestId,
    }

    debugLog(requestId, 'FINAL_RESPONSE', responseBody)
    debugTime(requestId, 'TOTAL_REQUEST_TIME', start)

    return Response.json(responseBody)

  } catch (error) {
    debugError(requestId, 'AI_GENERATION_FAILED', error)

    return Response.json(
      {
        error: 'Failed to generate meal suggestions. Please try again.',
        requestId,
      },
      { status: 500 },
    )
  }
}
