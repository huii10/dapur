'use client'

import { useState } from 'react'
import {
  ArrowRight,
  Bookmark,
  Check,
  Clock3,
  CookingPot,
  Leaf,
  Plus,
  Search,
  Sparkles,
  Users,
} from 'lucide-react'
import { Dialog, Food } from './ui'
import { getMealAvailability, type Meal, type PantryItem } from './demo-data'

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
  const readyCount = meals.filter((meal) => getMealAvailability(meal, pantry).ready).length
  const visible = meals.filter((meal) => {
    const status = getMealAvailability(meal, pantry)
    return (
      (filter === 'All recipes' || (filter === 'Ready to cook' ? status.ready : !status.ready)) &&
      `${meal.title} ${meal.uses.map((use) => use.name).join(' ')}`
        .toLowerCase()
        .includes(search.toLowerCase())
    )
  })
  return (
    <Dialog wide title="Choose your next meal" onClose={onClose}>
      <div className="p-5 sm:p-8">
        <div className="mb-3 flex items-center gap-1.5 pr-10 text-[9px] font-bold uppercase tracking-[1.7px] text-sage">
          <Sparkles size={13} />A LITTLE INSPIRATION. PLENTY OF POSSIBILITIES.
        </div>
        <h2 className="font-display text-[28px] font-bold tracking-[-.8px]">
          What sounds good tonight?
        </h2>
        <p className="mt-3 text-xs leading-6 text-muted">
          Choose from{' '}
          <strong className="font-semibold text-forest">{meals.length} recipe ideas</strong>,
          matched to your wok and full fridge. Near-matches are welcome here too.
        </p>
        <div className="my-5 flex flex-wrap items-center gap-2 text-[10px]">
          <span className="flex items-center gap-1 rounded-full bg-sage-light px-3 py-1.5 text-forest">
            <Check size={12} />
            {readyCount} ready to cook
          </span>
          <span className="flex items-center gap-1 rounded-full bg-[#f7edde] px-3 py-1.5 text-[#a68a5e]">
            <Plus size={12} />
            {meals.length - readyCount} with a few extras
          </span>
        </div>
        <label className="mb-4 flex items-center gap-2 rounded-xl border border-line bg-white px-3 py-3 text-muted">
          <Search size={15} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search meal suggestions"
            placeholder="Search a recipe or ingredient…"
            className="min-w-0 flex-1 text-xs text-ink outline-none"
          />
        </label>
        <div className="mb-5 flex flex-wrap gap-2">
          {['All recipes', 'Ready to cook', 'Missing ingredients'].map((option) => (
            <button
              key={option}
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={`rounded-full border px-3 py-2 text-[10px] ${filter === option ? 'border-forest bg-forest text-white' : 'border-line bg-white text-muted hover:border-sage'}`}
            >
              {option}
            </button>
          ))}
        </div>
        <p aria-live="polite" className="mb-3 text-[10px] text-muted">
          {visible.length} recipe{visible.length === 1 ? '' : 's'} · complete matches first ·
          quantities for {meals[0]?.servings ?? 2} serving
          {(meals[0]?.servings ?? 2) === 1 ? '' : 's'}
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {visible.map((meal) => {
            const status = getMealAvailability(meal, pantry)
            const fullyStocked = status.ingredients.filter((item) => item.missing === 0).length
            return (
              <article
                key={meal.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white"
              >
                <div className="relative flex h-32 items-center justify-center gap-0 overflow-hidden bg-[#f0f3e8] px-6">
                  {meal.uses.slice(0, 3).map((use) => (
                    <Food key={use.id} icon={use.icon} name={use.name} className="h-28 w-[30%]" />
                  ))}
                  <button
                    onClick={() => onSave(meal)}
                    aria-label={`${saved.some((item) => item.id === meal.id) ? 'Unsave' : 'Save'} ${meal.title}`}
                    className="absolute right-3 top-3 grid size-8 place-items-center rounded-full bg-white/95 text-sage"
                  >
                    <Bookmark
                      size={15}
                      fill={saved.some((item) => item.id === meal.id) ? 'currentColor' : 'none'}
                    />
                  </button>
                </div>
                <div className="flex flex-1 flex-col p-4">
                  <span
                    className={`mb-2 flex items-center gap-1 text-[9px] font-medium ${status.ready ? 'text-sage' : 'text-[#aa8a55]'}`}
                  >
                    {status.ready ? <Check size={12} /> : <Plus size={12} />}
                    {status.ready
                      ? 'You have everything!'
                      : `Missing ${status.missing.length} ingredient${status.missing.length === 1 ? '' : 's'}`}
                  </span>
                  <h3 className="font-display text-base font-bold leading-6 tracking-[-.4px]">
                    {meal.title}
                  </h3>
                  <div className="mb-3 mt-3 flex flex-wrap gap-x-3 gap-y-1.5 text-[9px] text-muted">
                    <span className="flex items-center gap-1">
                      <Clock3 size={11} />
                      {meal.minutes} min
                    </span>
                    <span className="flex items-center gap-1">
                      <Users size={11} />
                      {meal.servings ?? 2} servings
                    </span>
                    <span className="flex items-center gap-1">
                      <CookingPot size={11} />
                      {meal.equipment}
                    </span>
                  </div>
                  <div
                    className={`mb-4 rounded-lg p-3 text-[10px] leading-5 ${status.ready ? 'bg-[#f4f7ee] text-sage' : 'bg-[#fcf3e7] text-[#aa8957]'}`}
                  >
                    {status.ready ? (
                      <span className="flex items-center gap-1.5">
                        <Leaf size={12} />
                        All ingredients are in your fridge.
                      </span>
                    ) : (
                      <>
                        <p className="mb-1 font-semibold">You still need:</p>
                        <ul>
                          {status.missing.map((item) => (
                            <li key={item.key} className="flex justify-between gap-3">
                              <span>{item.name}</span>
                              <strong className="whitespace-nowrap font-semibold">
                                +{item.missing}g
                              </strong>
                            </li>
                          ))}
                        </ul>
                        <p className="mt-1.5 border-t border-[#eadfc9] pt-1.5 text-[9px]">
                          Shortfalls only—not the full recipe quantities.
                        </p>
                      </>
                    )}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-3">
                    <span className="text-[9px] text-muted">
                      {fullyStocked}/{status.ingredients.length} ingredients fully stocked
                    </span>
                    <button
                      onClick={() => onSelect(meal)}
                      className="flex items-center gap-1.5 text-[10px] font-semibold text-forest"
                    >
                      View recipe
                      <ArrowRight size={13} />
                    </button>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
        {!visible.length && (
          <div className="rounded-xl border border-dashed border-line p-8 text-center">
            <CookingPot size={28} className="mx-auto mb-3 text-sage" />
            <h3 className="font-display text-base font-semibold">
              Another little possibility awaits.
            </h3>
            <p className="my-3 text-xs text-muted">
              Try a different search or see all the recipes.
            </p>
            <button
              onClick={() => {
                setSearch('')
                setFilter('All recipes')
              }}
              className="text-xs font-semibold text-forest"
            >
              Show all recipes
            </button>
          </div>
        )}
        <p className="mt-5 text-center text-[9px] leading-5 text-muted">
          Predefined frontend recipes · amounts include your selected servings · browse first, cook
          when you choose.
        </p>
      </div>
    </Dialog>
  )
}
