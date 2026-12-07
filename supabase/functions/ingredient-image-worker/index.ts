import { createClient } from '@supabase/supabase-js'
import {
  ImageMagick,
  initializeImageMagick,
  MagickFormat,
} from '@imagemagick/magick-wasm'

const supabaseUrl = Deno.env.get('SUPABASE_URL')!
const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const admin = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const wasmSpecifier = 'npm:@imagemagick/magick-wasm@0.0.30'
const wasmBytes = await Deno.readFile(
  new URL('magick.wasm', import.meta.resolve(wasmSpecifier)),
)
await initializeImageMagick(wasmBytes)

const corsHeaders = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': 'authorization, apikey, content-type, x-client-info',
  'access-control-allow-methods': 'POST, OPTIONS',
}

function squareWebp(content: Uint8Array) {
  return ImageMagick.read(content, (image): Uint8Array => {
    image.resize(240, 240)
    return image.write(MagickFormat.WebP, (data) => data)
  })
}

async function imageFromCommons(name: string) {
  const search = new URL('https://commons.wikimedia.org/w/api.php')
  search.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `${name} food ingredient`,
    gsrnamespace: '6',
    gsrlimit: '6',
    prop: 'imageinfo',
    iiprop: 'url|extmetadata',
    iiurlwidth: '480',
    format: 'json',
  }).toString()
  const response = await fetch(search, { headers: { 'user-agent': 'DapurMate/1.0 ingredient image lookup' } })
  if (!response.ok) throw new Error(`Commons search returned ${response.status}`)
  const json = await response.json()
  const pages = Object.values(json?.query?.pages ?? {}) as Array<any>
  const match = pages.find((page) => {
    const title = String(page.title ?? '').toLowerCase()
    const image = page.imageinfo?.[0]
    return image?.thumburl?.startsWith('https://upload.wikimedia.org/')
      && !/logo|diagram|map|recipe|menu|packaging|label|drawing|icon/.test(title)
  })
  const info = match?.imageinfo?.[0]
  if (!info?.thumburl) return null
  return {
    url: info.thumburl as string,
    attribution: [info.extmetadata?.Artist?.value, info.extmetadata?.LicenseShortName?.value]
      .filter(Boolean).join(' · ').replace(/<[^>]*>/g, '').slice(0, 500),
  }
}

async function uploadImage(ingredientId: string, content: Uint8Array, attribution: string | null, externalImageUrl: string | null) {
  if (content.length > 5 * 1024 * 1024) throw new Error('Image exceeds 5 MB')
  const webp = squareWebp(content)
  const imagePath = `ingredients/${ingredientId}.webp`
  const { error: uploadError } = await admin.storage
    .from('ingredient-images')
    .upload(imagePath, webp, { contentType: 'image/webp', upsert: true })
  if (uploadError) throw uploadError

  const { error: ingredientError } = await admin.from('ingredients').update({
    image_path: imagePath,
    image_status: 'ready',
    external_image_url: externalImageUrl,
    image_attribution: attribution,
    updated_at: new Date().toISOString(),
  }).eq('id', ingredientId)
  if (ingredientError) throw ingredientError

  const { error: jobError } = await admin.from('ingredient_image_jobs').update({
    status: 'completed',
    locked_at: null,
    last_error: null,
    updated_at: new Date().toISOString(),
  }).eq('ingredient_id', ingredientId).eq('status', 'processing')
  if (jobError) throw jobError
}

async function retryJob(ingredientId: string, errorMessage: string) {
  const { data: job } = await admin.from('ingredient_image_jobs')
    .select('attempts,max_attempts').eq('ingredient_id', ingredientId)
    .eq('status', 'processing').maybeSingle()
  if (!job) return
  const retry = job.attempts < job.max_attempts
  const delayMinutes = Math.min(60, 2 ** Math.max(job.attempts, 1))
  const { error } = await admin.from('ingredient_image_jobs').update({
    status: retry ? 'queued' : 'failed',
    available_at: retry ? new Date(Date.now() + delayMinutes * 60_000).toISOString() : new Date().toISOString(),
    locked_at: null,
    last_error: errorMessage.slice(0, 500),
    updated_at: new Date().toISOString(),
  }).eq('ingredient_id', ingredientId).eq('status', 'processing')
  if (error) throw error
  await admin.from('ingredients').update({
    image_status: retry ? 'pending' : 'failed',
    updated_at: new Date().toISOString(),
  }).eq('id', ingredientId).is('image_path', null)
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: corsHeaders })

  const authorization = request.headers.get('authorization')
  const anonKey = request.headers.get('apikey')
  if (!authorization || !anonKey) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders })
  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: auth, error: authError } = await userClient.auth.getUser()
  if (authError || !auth.user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders })

  try {
    const body = await request.json()
    if (body.action === 'store_generated') {
      const ingredientId = String(body.ingredientId ?? '')
      const base64 = String(body.base64 ?? '')
      if (!/^[0-9a-f-]{36}$/i.test(ingredientId) || base64.length < 100 || base64.length > 7_000_000) {
        return Response.json({ error: 'Invalid generated image payload' }, { status: 400, headers: corsHeaders })
      }
      const { data: ingredient } = await admin.from('ingredients')
        .select('id,kind,created_by,is_published,image_path')
        .eq('id', ingredientId).maybeSingle()
      if (!ingredient || (ingredient.created_by !== auth.user.id && !ingredient.is_published)) {
        return Response.json({ error: 'Ingredient is not available to this user' }, { status: 404, headers: corsHeaders })
      }
      if (ingredient.kind !== 'biological') {
        return Response.json({ error: 'Packaged products are never generated' }, { status: 400, headers: corsHeaders })
      }
      const raw = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
      await uploadImage(ingredientId, raw, 'Generated by DapurMate AI', null)
      return Response.json({ stored: true }, { headers: corsHeaders })
    }

    if (body.action === 'retry') {
      const ingredientId = String(body.ingredientId ?? '')
      const { data: ingredient } = await admin.from('ingredients')
        .select('id,created_by,is_published').eq('id', ingredientId).maybeSingle()
      if (!ingredient || (ingredient.created_by !== auth.user.id && !ingredient.is_published)) {
        return Response.json({ error: 'Ingredient is not available to this user' }, { status: 404, headers: corsHeaders })
      }
      await retryJob(ingredientId, String(body.error ?? 'Image processing failed'))
      return Response.json({ retried: true }, { headers: corsHeaders })
    }

    if (body.action !== 'process') return Response.json({ error: 'Invalid action' }, { status: 400, headers: corsHeaders })
    const { data: jobs, error: claimError } = await admin.rpc('claim_ingredient_image_jobs', { p_limit: 3 })
    if (claimError) throw claimError

    const needsGeneration: Array<{ ingredientId: string; canonicalName: string; scientificName: string | null }> = []
    let processed = 0
    for (const job of jobs ?? []) {
      try {
        const candidate = await imageFromCommons(job.kind === 'packaged_product'
          ? `${job.product_identity} product`
          : job.scientific_name || job.canonical_name)
        if (candidate) {
          const response = await fetch(candidate.url)
          if (!response.ok) throw new Error(`Image download returned ${response.status}`)
          const bytes = new Uint8Array(await response.arrayBuffer())
          await uploadImage(job.ingredient_id, bytes, candidate.attribution || candidate.url, candidate.url)
          processed += 1
        } else if (job.kind === 'biological') {
          needsGeneration.push({
            ingredientId: job.ingredient_id,
            canonicalName: job.canonical_name,
            scientificName: job.scientific_name,
          })
        } else {
          await retryJob(job.ingredient_id, 'No suitable exact product image found; image generation is disabled for packaged products.')
        }
      } catch (error) {
        await retryJob(job.ingredient_id, error instanceof Error ? error.message : 'Image search failed')
      }
    }
    return Response.json({ claimed: jobs?.length ?? 0, processed, needsGeneration }, { headers: corsHeaders })
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : 'Worker failed' }, { status: 500, headers: corsHeaders })
  }
})
