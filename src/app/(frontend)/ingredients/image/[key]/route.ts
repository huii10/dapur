import { createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

export const runtime = 'nodejs'

async function getIngredient(request: NextRequest, key: string) {
  const supabase = await createClient()
  const { data: auth } = await supabase.auth.getUser()
  if (!auth.user) return { status: 'missing' as const }

  const query = supabase
    .from('ingredients')
    .select('id,image_path,external_image_url,image_status')
  const result = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(key)
    ? await query.eq('id', key).maybeSingle()
    : await query.eq('scientific_name', decodeURIComponent(key)).maybeSingle()

  if (result.error || !result.data) return { status: 'missing' as const }
  return { ...result.data, status: result.data.image_status }
}

export async function HEAD(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params
  const ingredient = await getIngredient(request, key)
  return new NextResponse(null, {
    status: ingredient.status === 'ready' ? 200 : 202,
    headers: {
      'x-ingredient-image-status': ingredient.status,
      'cache-control': 'no-store, max-age=0',
    },
  })
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ key: string }> },
) {
  const { key } = await params
  const ingredient = await getIngredient(request, key)
  const fallback = new URL('/ingredients/default.png', request.url)

  if ('image_path' in ingredient && ingredient.image_path) {
    const supabase = await createClient()
    const { data } = supabase.storage.from('ingredient-images').getPublicUrl(ingredient.image_path)
    return NextResponse.redirect(data.publicUrl, {
      headers: { 'cache-control': 'public, max-age=3600, stale-while-revalidate=86400' },
    })
  }

  if ('external_image_url' in ingredient && ingredient.external_image_url) {
    try {
      const external = new URL(ingredient.external_image_url)
      if (external.protocol === 'https:' && external.hostname === 'upload.wikimedia.org') {
        return NextResponse.redirect(external, {
          headers: { 'cache-control': 'public, max-age=300' },
        })
      }
    } catch {}
  }

  return NextResponse.redirect(fallback, {
    headers: {
      'x-ingredient-image-status': ingredient.status,
      'cache-control': 'no-store, max-age=0',
    },
  })
}
