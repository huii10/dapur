import OpenAI from 'openai'
import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function POST() {
  const supabase = await createClient()
  const { data: auth, error: authError } = await supabase.auth.getUser()
  if (authError || !auth.user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const generated: string[] = []
  let processed = 0
  for (let batch = 0; batch < 3; batch += 1) {
    const { data, error } = await supabase.functions.invoke('ingredient-image-worker', {
      body: { action: 'process', limit: 3 },
    })
    if (error) return NextResponse.json({ error: 'Image jobs could not be started' }, { status: 502 })
    processed += data?.processed ?? 0

    for (const job of data?.needsGeneration ?? []) {
      if (!process.env.OPENAI_API_KEY) {
        await supabase.functions.invoke('ingredient-image-worker', {
          body: { action: 'retry', ingredientId: job.ingredientId, error: 'Image generation is not configured' },
        })
        continue
      }

      try {
        const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
        const response = await openai.images.generate({
          model: 'gpt-image-2',
          size: '1024x1024',
          quality: 'low',
          output_format: 'webp',
          prompt: `Create a realistic, unbranded reference image of ${job.canonicalName}${job.scientificName ? ` (${job.scientificName})` : ''}. Show only the identifiable biological ingredient, centered, isolated on a clean pure white background, soft even studio lighting, no text, labels, packaging, plate, utensils, garnish, or extra ingredients. Square composition suitable for a small pantry thumbnail.`,
        })
        const base64 = response.data?.[0]?.b64_json
        if (!base64) throw new Error('Image generation returned no image data')

        const stored = await supabase.functions.invoke('ingredient-image-worker', {
          body: { action: 'store_generated', ingredientId: job.ingredientId, base64 },
        })
        if (stored.error) throw stored.error
        generated.push(job.ingredientId)
      } catch (error) {
        await supabase.functions.invoke('ingredient-image-worker', {
          body: {
            action: 'retry',
            ingredientId: job.ingredientId,
            error: error instanceof Error ? error.message.slice(0, 500) : 'Image generation failed',
          },
        })
      }
    }

    if ((data?.claimed ?? 0) < 3) break
  }

  return NextResponse.json({ processed, generated })
}
