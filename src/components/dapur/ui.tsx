'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { X, CookingPot, ShoppingBasket, Package, Milk, Beef } from 'lucide-react'
import Image from 'next/image'
import { ingredientImageForName } from './utils/pantry-icon'

export function Food({
  icon,
  name,
  className = '',
}: {
  icon: string | null
  name: string
  className?: string
}) {
  const imageEndpoint = icon?.startsWith('/ingredients/image/') ? icon : null
  const [resolvedIngredientImage, setResolvedIngredientImage] = useState<string | null>(null)

  useEffect(() => {
    setResolvedIngredientImage(null)
    if (!imageEndpoint) return

    let active = true
    let attempts = 0
    let timer: ReturnType<typeof setTimeout>
    const checkImage = async () => {
      try {
        const response = await fetch(imageEndpoint, { method: 'HEAD', cache: 'no-store' })
        const status = response.headers.get('x-ingredient-image-status')
        if (!active) return
        if (status === 'ready') {
          setResolvedIngredientImage(`${imageEndpoint}?v=${Date.now()}`)
          return
        }
      } catch {}
      attempts += 1
      if (active && attempts < 30) timer = setTimeout(checkImage, 2500)
    }
    timer = setTimeout(checkImage, 1200)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [imageEndpoint])

  if (resolvedIngredientImage) {
    return (
      <Image
        src={resolvedIngredientImage}
        width={160}
        height={160}
        alt={name}
        loading="eager"
        className={`object-contain mix-blend-multiply ${className}`}
        draggable={false}
      />
    )
  }

  if (icon) {
    if (icon.startsWith('https://') || icon.startsWith('http://'))
      return (
        <Image
          src={icon}
          width={160}
          height={160}
          alt={name}
          loading="eager"
          className={`object-contain mix-blend-multiply ${className}`}
          draggable={false}
        />
      )
    if (icon.startsWith('data:image/webp;base64,'))
      return (
        <Image
          src={icon}
          width={160}
          height={160}
          alt={name}
          loading="eager"
          unoptimized
          className={`object-contain ${className}`}
          draggable={false}
        />
      )
    if (icon.startsWith('emoji:'))
      return (
        <span
          role="img"
          aria-label={name}
          className={`flex items-center justify-center text-[3rem] ${className}`}
        >
          {icon.slice(6)}
        </span>
      )
  }

  const imageByName = ingredientImageForName(name)
  const bundledIcons = new Set([
    'tomato',
    'tofu',
    'mushroom',
    'kangkung',
    'eggs',
    'chicken',
    'carrot',
    'cabbage',
  ])
  const image = imageByName ?? (icon && bundledIcons.has(icon) ? `/ingredients/${icon}.webp` : null)

  if (!image) {
    return (
      <span
        role="img"
        aria-label={`${name} image not available yet`}
        className={`flex items-center justify-center text-muted/50 ${className}`}
      >
        <Package size={32} strokeWidth={1.4} />
      </span>
    )
  }

  return (
    <Image
      src={image.startsWith('/') ? image : `/ingredients/${image}`}
      width={160}
      height={160}
      alt={name}
      loading="eager"
      className={`object-contain mix-blend-multiply ${className}`}
      draggable={false}
    />
  )
}

export function Dialog({
  children,
  onClose,
  wide = false,
  dark = false,
  title,
}: {
  children: ReactNode
  onClose: () => void
  wide?: boolean
  dark?: boolean
  title: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    const previous = document.activeElement as HTMLElement
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeRef.current()
      if (e.key === 'Tab') {
        const elements = ref.current?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input, textarea, select, a[href], [tabindex="0"]',
        )
        if (!elements?.length) return
        const first = elements[0],
          last = elements[elements.length - 1]
        if (
          e.shiftKey &&
          (document.activeElement === first || document.activeElement === ref.current)
        ) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', key)
    return () => {
      document.body.style.overflow = overflow
      document.removeEventListener('keydown', key)
      previous?.focus()
    }
  }, [])
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/45 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`relative max-h-[94dvh] w-full overflow-y-auto rounded-3xl shadow-2xl outline-none ${wide ? 'max-w-3xl' : 'max-w-lg'} ${dark ? 'bg-[#192c25] text-white' : 'bg-cream text-ink'}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          aria-label="Close dialog"
          className={`absolute right-4 top-4 z-20 grid size-9 place-items-center rounded-full ${dark ? 'bg-white/10 text-white hover:bg-white/20' : 'bg-white/90 text-ink hover:bg-white'}`}
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  )
}

export function WokArt({
  children,
  active = false,
  small = false,
  fullness = 0,
}: {
  children?: ReactNode
  active?: boolean
  small?: boolean
  fullness?: number
}) {
  const liquid = Math.max(0, Math.min(100, fullness))
  return (
    <div className={`relative mx-auto ${small ? 'h-44 w-64' : 'h-48 w-[284px] max-w-full'}`}>
      <svg
        viewBox="0 0 320 220"
        className="absolute inset-0 h-full w-full overflow-visible"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={small ? 'pan-small' : 'pan'} x1="0" x2=".4" y1="0" y2="1">
            <stop stopColor="#4e5b54" />
            <stop offset="1" stopColor="#1d2c26" />
          </linearGradient>
          <linearGradient id={small ? 'rim-small' : 'rim'}>
            <stop stopColor="#738078" />
            <stop offset=".5" stopColor="#d0d4c9" />
            <stop offset="1" stopColor="#536059" />
          </linearGradient>
        </defs>
        <ellipse cx="139" cy="184" rx="101" ry="11" fill="#274432" opacity=".09" />
        <path d="m231 103 60-37q10-5 14 2t-5 12l-61 38" fill="#c3a480" />
        <path d="m232 105 21-12 5 11-21 12" fill="#59625b" />
        <path d="M31 106c5 102 200 103 208 0Z" fill={`url(#${small ? 'pan-small' : 'pan'})`} />
        <ellipse cx="135" cy="106" rx="104" ry="48" fill={`url(#${small ? 'rim-small' : 'rim'})`} />
        <ellipse cx="135" cy="105" rx="98" ry="43" fill="#2c3b32" />
        <ellipse cx="135" cy="104" rx="82" ry="32" fill="#39463b" />
        {liquid > 0 && (
          <g>
            <ellipse
              cx="135"
              cy="108"
              rx={22 + liquid * 0.58}
              ry={8 + liquid * 0.21}
              fill="#bf9757"
              opacity={0.24 + liquid * 0.004}
            />
            <path
              d={`M${86 - liquid * 0.2} 105 Q135 ${99 - liquid * 0.04} ${184 + liquid * 0.2} 105`}
              stroke="#f3d99e"
              strokeWidth="2"
              opacity=".42"
              fill="none"
            />
          </g>
        )}
        <path d="M24 102c-30-20-28 19 9 20" stroke="#78847a" strokeWidth="8" fill="none" />
        <path
          d="M51 134c23 28 99 42 154 13"
          stroke="#768277"
          opacity=".5"
          strokeWidth="2"
          fill="none"
        />
      </svg>
      {active && (
        <div className="pointer-events-none absolute inset-x-14 -top-1 h-20" aria-hidden="true">
          <span className="steam steam-one" />
          <span className="steam steam-two" />
          <span className="steam steam-three" />
        </div>
      )}
      <div className="absolute left-[15%] right-[25%] top-[25%] flex h-[43%] flex-wrap items-center justify-center gap-0">
        {children}
      </div>
    </div>
  )
}
