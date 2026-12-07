'use client'

import { useRef, useState } from 'react'
import { motion, useMotionValue, useTransform, AnimatePresence } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Check,
  ChefHat,
  Clock3,
  CookingPot,
  Flame,
  Info,
  Leaf,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react'
import { Dialog, Food } from './ui'
import { getMealAvailability } from './utils/meal-consumption'
import type { Meal, PantryItem } from '@/lib/data/types'

// ─── Swipe tutorial ────────────────────────────────────────────────────────────

function SwipeHintPanel({ onDismiss }: { onDismiss: () => void }) {
  return (
    <motion.div
      key="hint"
      initial={{ opacity: 0, scale: 0.97 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.97, transition: { duration: 0.15 } }}
      className="absolute inset-0 flex flex-col items-center justify-center gap-5 rounded-2xl bg-[#f7f8f4] px-6"
    >
      <div className="flex items-center gap-1.5 text-[9px] font-bold uppercase tracking-[1.5px] text-sage">
        <Sparkles size={11} />
        How to browse
      </div>
      <div className="flex w-full max-w-[260px] flex-col gap-3">
        <div className="flex items-center gap-3 rounded-xl bg-[#edf4e6] px-4 py-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#4a7c59] text-white">
            <Check size={16} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-ink">Swipe right</p>
            <p className="text-[10px] text-muted">I want to cook this tonight</p>
          </div>
          <ArrowRight size={14} className="shrink-0 text-sage" />
        </div>
        <div className="flex items-center gap-3 rounded-xl bg-[#fdf0f0] px-4 py-3">
          <div className="grid size-9 shrink-0 place-items-center rounded-full bg-[#c0463a] text-white">
            <X size={16} />
          </div>
          <div className="flex-1">
            <p className="text-xs font-semibold text-ink">Swipe left</p>
            <p className="text-[10px] text-muted">Not today, skip this one</p>
          </div>
          <ArrowLeft size={14} className="shrink-0 text-[#c0463a]" />
        </div>
        <p className="rounded-xl bg-[#f0ede8] px-4 py-3 text-center text-[10px] text-muted">
          Or tap <strong className="font-semibold text-ink">Cook Now</strong> /{' '}
          <strong className="font-semibold text-ink">✕ Skip</strong> inside each card.
        </p>
      </div>
      <button
        onClick={onDismiss}
        className="rounded-xl bg-[#3d5c40] px-6 py-2.5 text-xs font-semibold text-white active:bg-[#2f4832]"
      >
        Got it, let's go!
      </button>
    </motion.div>
  )
}

// ─── Recipe card ───────────────────────────────────────────────────────────────

function RecipeCard({
  meal,
  pantry,
  saved,
  onSave,
  onCook,
  onSkip,
  total,
  index,
}: {
  meal: Meal
  pantry: PantryItem[]
  saved: Meal[]
  onSave: (meal: Meal) => void
  onCook: (meal: Meal) => void
  onSkip: () => void
  total: number
  index: number
}) {
  const status = getMealAvailability(meal, pantry)
  // Track drag x for overlay opacity (manual, doesn't affect card position)
  const dragX = useMotionValue(0)
  const cookOpacity = useTransform(dragX, [20, 110], [0, 1])
  const skipOpacity = useTransform(dragX, [-110, -20], [1, 0])
  // Ref stores exit direction so exit animation can read it synchronously
  const exitXRef = useRef(0)

  function handleDragEnd(
    _: unknown,
    info: { offset: { x: number }; velocity: { x: number } },
  ) {
    const { offset, velocity } = info
    if (offset.x > 80 || velocity.x > 600) {
      exitXRef.current = 700
      onCook(meal)
    } else if (offset.x < -80 || velocity.x < -600) {
      exitXRef.current = -700
      onSkip()
    } else {
      // Not enough — reset overlay
      dragX.set(0)
    }
  }

  return (
    <motion.div
      key={meal.id}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1, transition: { duration: 0.18 } }}
      exit={{
        x: exitXRef.current,
        opacity: 0,
        rotate: exitXRef.current > 0 ? 14 : exitXRef.current < 0 ? -14 : 0,
        transition: { duration: 0.22, ease: [0.25, 0.1, 0.25, 1] },
      }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.7}
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 600, bounceDamping: 28 }}
      onDrag={(_, info) => dragX.set(info.offset.x)}
      onDragEnd={handleDragEnd}
      className="absolute inset-0 flex cursor-grab flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-sm active:cursor-grabbing"
    >
      {/* Cook-right overlay */}
      <motion.div
        style={{ opacity: cookOpacity }}
        className="pointer-events-none absolute inset-0 z-10 flex items-start justify-end rounded-2xl bg-[#3d5c40]/10 p-4"
      >
        <span className="flex items-center gap-1.5 rounded-full bg-[#3d5c40] px-4 py-2 text-xs font-bold text-white shadow-md">
          <Check size={15} /> Cook tonight!
        </span>
      </motion.div>

      {/* Skip-left overlay */}
      <motion.div
        style={{ opacity: skipOpacity }}
        className="pointer-events-none absolute inset-0 z-10 flex items-start justify-start rounded-2xl bg-[#c0463a]/10 p-4"
      >
        <span className="flex items-center gap-1.5 rounded-full bg-[#c0463a] px-4 py-2 text-xs font-bold text-white shadow-md">
          <X size={15} /> Not today
        </span>
      </motion.div>

      {/* Image (top 42%) */}
      <div
        className="relative flex shrink-0 items-center justify-center overflow-hidden bg-[#edf0e3]"
        style={{ height: '42%' }}
      >
        {meal.uses.slice(0, 3).map((use) => (
          <Food key={use.id} icon={use.icon} name={use.name} className="h-[85%] w-[30%]" />
        ))}
        {/* Counter */}
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-0.5 text-[9px] font-semibold text-muted">
          {index + 1} / {total}
        </span>
        {/* Bookmark */}
        <button
          onClick={() => onSave(meal)}
          aria-label={`${saved.some((s) => s.id === meal.id) ? 'Unsave' : 'Save'} ${meal.title}`}
          className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/95 text-sage"
        >
          <Bookmark
            size={14}
            fill={saved.some((s) => s.id === meal.id) ? 'currentColor' : 'none'}
          />
        </button>
        {/* Status badge */}
        <span
          className={`absolute bottom-3 left-3 flex items-center gap-1 rounded-full px-2.5 py-1 text-[9px] font-medium ${
            status.ready ? 'bg-[#e4ede0] text-sage' : 'bg-[#fdf0df] text-[#aa8a55]'
          }`}
        >
          {status.ready ? <Check size={9} /> : <Plus size={9} />}
          {status.ready ? 'Ready to cook' : `${status.missing.length} missing`}
        </span>
      </div>

      {/* Content (bottom 58%) */}
      <div className="flex min-h-0 flex-1 flex-col p-4 pb-3">
        {/* Title */}
        <h3 className="shrink-0 font-display text-[21px] font-bold leading-tight tracking-[-.5px] line-clamp-2">
          {meal.title}
        </h3>
        {meal.malayTitle && (
          <p className="shrink-0 mt-0.5 font-editorial text-xs italic text-sage">
            {meal.malayTitle}
          </p>
        )}

        {/* Meta */}
        <div className="mt-2 shrink-0 flex flex-wrap gap-x-3 gap-y-0.5 text-[9.5px] text-muted">
          <span className="flex items-center gap-1">
            <Clock3 size={10} />
            {meal.minutes} min
          </span>
          <span className="flex items-center gap-1">
            <Users size={10} />
            {meal.servings ?? 2} servings
          </span>
          <span className="flex items-center gap-1">
            <CookingPot size={10} />
            {meal.equipment}
          </span>
          <span className="flex items-center gap-1">
            <Flame size={10} />
            {meal.spice}
          </span>
        </div>

        {/* Description */}
        {meal.description && (
          <p className="mt-2 shrink-0 text-[10.5px] leading-[1.6] text-muted line-clamp-2">
            {meal.description}
          </p>
        )}

        {/* Ingredient status — pushed to bottom with mt-auto */}
        <div className="mt-auto shrink-0">
          {status.ready ? (
            <div className="flex items-center gap-1.5 rounded-lg bg-[#f2f6ec] px-3 py-2 text-[10px] text-sage">
              <Leaf size={10} />
              All ingredients in your fridge.
            </div>
          ) : (
            <div className="rounded-lg bg-[#fcf3e7] px-3 py-2 text-[10px] text-[#aa8957]">
              <span className="font-semibold">Still need: </span>
              {status.missing.map((item, i) => (
                <span key={item.key}>
                  {i > 0 && ' · '}
                  {item.name}{' '}
                  <strong className="font-semibold">+{item.missing}g</strong>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Action buttons inside card */}
        <div className="mt-3 shrink-0 flex gap-2">
          <button
            onClick={onSkip}
            aria-label="Skip this recipe"
            className="flex items-center gap-1.5 rounded-xl border border-line px-4 py-2.5 text-[11px] font-medium text-muted transition-colors hover:border-[#c0463a] hover:text-[#c0463a]"
          >
            <X size={13} />
            Skip
          </button>
          <button
            onClick={() => onCook(meal)}
            aria-label={`Cook ${meal.title} now`}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#3d5c40] py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#2f4832] active:bg-[#273d2a]"
          >
            <CookingPot size={14} />
            Cook Now
            <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </motion.div>
  )
}

// ─── Main component ────────────────────────────────────────────────────────────

export default function RecipeBrowser({
  meals,
  pantry,
  saved,
  onSelect,
  onSave,
  onClose,
}: {
  meals: Meal[]
  pantry: PantryItem[]
  saved: Meal[]
  onSelect: (meal: Meal) => void
  onSave: (meal: Meal) => void
  onClose: () => void
}) {
  const [filter, setFilter] = useState('All recipes')
  const [search, setSearch] = useState('')
  const [showHint, setShowHint] = useState(true)
  const [currentIndex, setCurrentIndex] = useState(0)
  const [cookCount, setCookCount] = useState(0)

  const readyCount = meals.filter((m) => getMealAvailability(m, pantry).ready).length

  const filtered = meals.filter((meal) => {
    const status = getMealAvailability(meal, pantry)
    const matchFilter =
      filter === 'All recipes' || (filter === 'Ready to cook' ? status.ready : !status.ready)
    const matchSearch = `${meal.title} ${meal.uses.map((u) => u.name).join(' ')}`
      .toLowerCase()
      .includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  const currentMeal = filtered[currentIndex]
  const done = currentIndex >= filtered.length && filtered.length > 0
  const progress = filtered.length > 0 ? Math.min(currentIndex / filtered.length, 1) : 0

  const handleSkip = () => setCurrentIndex((i) => i + 1)
  const handleCook = (meal: Meal) => {
    setCookCount((n) => n + 1)
    onSelect(meal)
  }
  const resetFilter = () => {
    setSearch('')
    setFilter('All recipes')
    setCurrentIndex(0)
  }

  return (
    <Dialog wide title="Choose your next meal" onClose={onClose}>
      {/* Fixed-height column — no vertical scroll */}
      <div
        className="flex flex-col gap-2.5 overflow-hidden p-4 sm:p-5"
        style={{ height: 'min(90dvh, 700px)' }}
      >
        {/* ── Header ── */}
        <div className="shrink-0 pr-10">
          <div className="mb-1 flex items-center gap-1.5 text-[8.5px] font-bold uppercase tracking-[1.5px] text-sage">
            <Sparkles size={10} />
            A LITTLE INSPIRATION. PLENTY OF POSSIBILITIES.
          </div>
          <div className="flex items-center gap-2">
            <h2 className="font-display text-[22px] font-bold leading-tight tracking-[-.6px]">
              What sounds good tonight?
            </h2>
            <button
              onClick={() => setShowHint(true)}
              aria-label="Show swipe guide"
              className="ml-auto grid size-6 shrink-0 place-items-center rounded-full border border-line text-muted hover:border-sage hover:text-sage"
            >
              <Info size={12} />
            </button>
          </div>
          <div className="mt-1 flex items-center gap-3 text-[9.5px]">
            <span className="flex items-center gap-1 text-sage">
              <Check size={10} />
              {readyCount} ready
            </span>
            <span className="flex items-center gap-1 text-[#a68a5e]">
              <Plus size={10} />
              {meals.length - readyCount} with extras
            </span>
          </div>
        </div>

        {/* ── Search ── */}
        <label className="shrink-0 flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-muted">
          <Search size={13} />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setCurrentIndex(0)
            }}
            aria-label="Search meal suggestions"
            placeholder="Search a recipe or ingredient…"
            className="min-w-0 flex-1 text-xs text-ink outline-none"
          />
          {search && (
            <button onClick={() => { setSearch(''); setCurrentIndex(0) }}>
              <X size={12} />
            </button>
          )}
        </label>

        {/* ── Filters ── */}
        <div className="shrink-0 flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
          {['All recipes', 'Ready to cook', 'Missing ingredients'].map((option) => (
            <button
              key={option}
              onClick={() => { setFilter(option); setCurrentIndex(0) }}
              aria-pressed={filter === option}
              className={`shrink-0 rounded-full border px-3 py-1 text-[10px] transition ${
                filter === option
                  ? 'border-forest bg-forest text-white'
                  : 'border-line bg-white text-muted hover:border-sage'
              }`}
            >
              {option}
            </button>
          ))}
        </div>

        {/* ── Progress bar + swipe labels ── */}
        {filtered.length > 0 && !showHint && (
          <div className="shrink-0 flex items-center gap-2.5">
            <span className="flex items-center gap-0.5 text-[9px] text-[#c0463a]">
              <ArrowLeft size={10} /> Skip
            </span>
            <div className="flex flex-1 items-center gap-2">
              <div className="h-[3px] flex-1 overflow-hidden rounded-full bg-line">
                <div
                  className="h-full rounded-full bg-sage transition-all duration-300"
                  style={{ width: `${progress * 100}%` }}
                />
              </div>
              <span className="text-[9px] tabular-nums text-muted">
                {done ? filtered.length : currentIndex + 1}/{filtered.length}
              </span>
            </div>
            <span className="flex items-center gap-0.5 text-[9px] text-sage">
              Cook <ArrowRight size={10} />
            </span>
          </div>
        )}

        {/* ── Card deck — takes all remaining height ── */}
        <div className="relative min-h-0 flex-1">
          <AnimatePresence mode="wait" initial={false}>
            {showHint ? (
              /* Tutorial panel inside card area */
              <SwipeHintPanel key="hint" onDismiss={() => setShowHint(false)} />
            ) : filtered.length === 0 ? (
              /* No results */
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line p-6 text-center"
              >
                <CookingPot size={26} className="text-sage" />
                <div>
                  <h3 className="font-display text-sm font-semibold">Nothing matches yet.</h3>
                  <p className="mt-1 text-xs text-muted">Try a different search or filter.</p>
                </div>
                <button onClick={resetFilter} className="text-xs font-semibold text-forest">
                  Show all recipes
                </button>
              </motion.div>
            ) : done ? (
              /* Done — stays in card slot */
              <motion.div
                key="done"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-line bg-[#f7f8f4] p-6 text-center"
              >
                <ChefHat size={30} className="text-sage" />
                <div>
                  <h3 className="font-display text-base font-semibold">You've seen them all!</h3>
                  <p className="mt-1.5 text-xs text-muted">
                    {cookCount > 0
                      ? `You chose ${cookCount} recipe${cookCount === 1 ? '' : 's'} to cook.`
                      : 'No pick yet — start over or change the filter.'}
                  </p>
                </div>
                <button
                  onClick={() => setCurrentIndex(0)}
                  className="flex items-center gap-1.5 rounded-xl bg-[#3d5c40] px-4 py-2 text-xs font-semibold text-white"
                >
                  <RefreshCw size={12} />
                  See again
                </button>
              </motion.div>
            ) : (
              /* Swipe deck */
              <motion.div
                key="deck"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0"
              >
                {/* Stack depth shadows */}
                {filtered[currentIndex + 2] && (
                  <div
                    className="absolute inset-0 rounded-2xl border border-line bg-white"
                    style={{ transform: 'translateY(8px) scale(0.93)', opacity: 0.35 }}
                  />
                )}
                {filtered[currentIndex + 1] && (
                  <div
                    className="absolute inset-0 rounded-2xl border border-line bg-white"
                    style={{ transform: 'translateY(4px) scale(0.966)', opacity: 0.6 }}
                  />
                )}
                {/* Active card */}
                <AnimatePresence mode="wait">
                  {currentMeal && (
                    <RecipeCard
                      key={currentMeal.id}
                      meal={currentMeal}
                      pantry={pantry}
                      saved={saved}
                      onSave={onSave}
                      onCook={handleCook}
                      onSkip={handleSkip}
                      total={filtered.length}
                      index={currentIndex}
                    />
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </Dialog>
  )
}
