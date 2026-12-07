'use client'

import { ChangeEvent, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import Image from 'next/image'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  AlertTriangle,
  Bell,
  Bookmark,
  Check,
  ChefHat,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  Clock3,
  CookingPot,
  Download,
  FileImage,
  Flame,
  Heart,
  Leaf,
  Lightbulb,
  Loader2,
  Minus,
  Pause,
  Pencil,
  Play,
  Plus,
  Refrigerator,
  RotateCcw,
  ScanLine,
  Search,
  ShieldCheck,
  Sparkles,
  Sprout,
  Timer,
  Trash2,
  Trophy,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import { Dialog, Food, WokArt } from './ui'
import RecipeBrowser from './RecipeBrowser'
import { playKitchenSound } from './audio'

import { type DapurData } from '@/lib/data/dapur-data'
import { deleteLocalData, loadLocalData, saveLocalData } from '@/lib/data/local-data'
import { defaultStaples } from '@/lib/data/default'
import { findMealSuggestions } from '@/lib/api/meal-suggestions'

import { calculateMealConsumption, consumeMealIngredients, getMealAvailability } from './utils/meal-consumption'

import type {
  PantryItem,
  Meal,
  ChefCard,
  Preferences,
  ReceiptIngredient,
} from '@/lib/data/types'
import { matchReceiptText, scanReceipt } from '@/lib/api/receipt-scanning'
import { createChefCard, createPantryItem, deletePantryItem, getChefCardsFeed, resetDemoData, stockReceiptItems, updateChefCard, updatePantryItem, updatePreferences } from '@/lib/data/actions'
import { ingredientImageForName } from './utils/pantry-icon'
import { signOut } from '@/lib/auth/client'

type View = 'My Kitchen' | 'Community Fridge' | 'Chef Passport' | 'Saved recipes'
type ModalType = 'receipt' | 'add' | 'help' | 'notifications' | 'profile' | null

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-forest px-5 py-3 text-xs font-semibold text-white transition hover:bg-forest/90 disabled:cursor-not-allowed disabled:opacity-40'
const fieldClass =
  'w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm outline-none focus:border-forest'

export default function DapurMate({
  initialData,
}: {
  initialData: DapurData
}) {
  const displayName = initialData.userName || 'Home cook'
  const displayInitial = displayName.charAt(0).toUpperCase()

  const fileRef = useRef<HTMLInputElement>(null)
  const generationRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Database Data
  const [preferences, setPreferences] = useState(initialData.preferences)
  const [pantry, setPantry] = useState(initialData.pantry)
  const [cards, setCards] = useState(initialData.chefCards)
  const [feedCards, setFeedCards] = useState(initialData.feedCards)

  // Local Data
  const [staples, setStaples] = useState(['Garlic', 'Kicap manis', 'Cooking oil'])
  const [selected, setSelected] = useState<string[]>([])
  const [saved, setSaved] = useState<Meal[]>([])

  // View State Data
  const [view, setView] = useState<View>('My Kitchen')
  const [ready, setReady] = useState(false)
  const [category, setCategory] = useState('all')
  const [search, setSearch] = useState('')
  const [searchOpen, setSearchOpen] = useState(false)
  const [modal, setModal] = useState<ModalType>(null)
  const [sound, setSound] = useState(false)
  const [toast, setToast] = useState('')
  const [dragOver, setDragOver] = useState(false)
  const [meals, setMeals] = useState<Meal[] | null>(null)
  const [recipeIndex, setRecipeIndex] = useState<number | null>(null)
  const [cooking, setCooking] = useState<Meal | null>(null)
  const [finished, setFinished] = useState<Meal | null>(null)
  const [receiptStage, setReceiptStage] = useState<'start' | 'review' | 'done'>('start')
  const [receiptPreview, setReceiptPreview] = useState('')
  const [receiptFileName, setReceiptFileName] = useState('')
  const [receiptText, setReceiptText] = useState<string>('')
  const [receiptItems, setReceiptItems] = useState<ReceiptIngredient[]>([])
  const [receiptChosen, setReceiptChosen] = useState<String[]>([])
  const [communityFilter, setCommunityFilter] = useState('All remixes')
  const [addName, setAddName] = useState('')
  const [addGrams, setAddGrams] = useState(250)
  const [addDays, setAddDays] = useState(5)
  const [addCategoryId, setAddCategoryId] = useState(initialData.categories[0]?.id ?? '')
  const [editingPantryItem, setEditingPantryItem] = useState<PantryItem | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<PantryItem | null>(null)
  const [editGrams, setEditGrams] = useState(0)
  const [editDays, setEditDays] = useState(0)
  const [editCategoryId, setEditCategoryId] = useState('')
  const [resetConfirm, setResetConfirm] = useState(false)

  const [isAddingPantry, setIsAddingPantry] = useState(false)
  const [isSavingPantryEdit, setIsSavingPantryEdit] = useState(false)
  const [isDeletingPantryItem, setIsDeletingPantryItem] = useState(false)
  const [isScanning, setIsScanning] = useState(false)
  const [isMatchingReceipt, setIsMatchingReceipt] = useState(false)
  const [isStocking, setIsStocking] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  // const [isUpdatingPreferences, setIsUpdatingPreferences] = useState(false)
  const [isUpdatingCard, setIsUpdatingCard] = useState(false)
  const [isResetting, setIsResetting] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [isSigningOut, setIsSigningOut] = useState(false)

  // Others
  const totalRescued = cards.reduce((sum, c) => sum + c.meal.rescued, 0)
  const totalSavings = cards.reduce((sum, c) => sum + c.meal.savings, 0)

  const picked = pantry.filter((i) => selected.includes(i.id) && i.grams > 0)
  const wokFillPercent = Math.min(100, Math.round(picked.reduce((sum, item) => sum + item.grams, 0) / 1500 * 100))
  const hasProteinSelected = picked.some((item) => item.category.name.toLowerCase().includes('protein'))
  const urgent = pantry.filter((i) => i.days <= 2 && i.grams > 0)
  const displayedItems = pantry
    .filter(
      (i) =>
        (category === 'all' ||
          (category === 'use-soon' && i.days <= 2) ||
          category === i.category.id) &&
        `${i.name} ${i.localName}`.toLowerCase().includes(search.toLowerCase()),
    )
    .sort((a, b) => a.days - b.days)

  const filteredFeed = feedCards.filter(
    (c) =>
      communityFilter === 'All remixes' ||
      c.meal.uses.some((i) => i.icon === communityFilter.toLowerCase()),
  )

  // Load Local Data
  useEffect(() => {
    try {
      const localData = loadLocalData()
      setSelected(localData.selected)
      setStaples(localData.staples)
      setSaved(localData.saved.filter((m: Meal) => m.uses && m.steps))
    } catch {
      setToast('Browser storage is unavailable. Your pantry will still work, but saved recipes may not stay on this device.')
    }

    setReady(true)
    return () => {
      if (generationRef.current) clearTimeout(generationRef.current)
    }
  }, [])

  useEffect(() => {
    if (ready) void fetch('/api/ingredient-images/process', { method: 'POST' }).catch(() => {})
  }, [ready])

  // Save Local Data
  useEffect(() => {
    if (!ready) return
    try {
      saveLocalData({
        selected,
        staples,
        saved,
      });
    } catch {
      /* Continue if this browser cannot save local recipes. */
    }
  }, [ready, pantry, selected, preferences, staples, cards, saved])

  // Clean up previous preview URL to prevent memory leaks
  useEffect(
    () => () => {
      if (receiptPreview) URL.revokeObjectURL(receiptPreview)
    },
    [receiptPreview],
  )

  // Handle Toast
  useEffect(() => {
    if (toast) {
      const id = setTimeout(() => setToast(''), 4500)
      return () => clearTimeout(id)
    }
  }, [toast])

  // Periodic feed refreshing
  const refreshFeed = useCallback(async () => {
    try {
      const feed = await getChefCardsFeed()
      setFeedCards(feed)
    } catch (error) {
      console.error('Failed to refresh chef feed:', error)
    }
  }, [])

  useEffect(() => {
    const interval = setInterval(refreshFeed, 30_000)
    return () => clearInterval(interval)
  }, [refreshFeed])

  // Restore the starter pantry and clear saved local recipes.
  async function resetDemo() {
    if (isResetting) return

    setIsResetting(true)
    try {
      deleteLocalData()
      await resetDemoData()
      // await signOut()

    } finally {
      setIsResetting(false)

      setTimeout(() => {
        window.location.reload();
      }, 500);
    }
  }

  // Handle Selecting Pantry Item
  function selectItem(id: string, force = false) {
    setSelected((prev) =>
      prev.includes(id) ? (force ? prev : prev.filter((i) => i !== id)) : [...prev, id],
    )
    if (sound && !selected.includes(id)) playKitchenSound('sizzle')
  }

  // Handle Meal Bookmark
  function bookmarkAMeal(meal: Meal) {
    const exists = saved.some((i) => i.id === meal.id)
    setSaved((prev) => (exists ? prev.filter((i) => i.id !== meal.id) : [...prev, meal]))
    setToast(exists ? 'Removed from your saved recipes.' : 'Saved for another hungry evening.')
  }

  async function handlePreferenceUpdate(
    updates: Partial<Preferences>
  ) {
    const previous = preferences

    setPreferences((prev) => ({
      ...prev,
      ...updates,
    }))

    try {
      await updatePreferences(updates)
    } catch (error) {
      // Revert if database update fails
      setPreferences(previous)
      alert('Failed to save preferences. Please try again.')
    }
  }

  async function handleToggleCardShared(card: ChefCard) {
    if (isUpdatingCard) return

    const shared = !card.shared

    // Optimistic update
    setCards(prev =>
      prev.map(c =>
        c.id === card.id
          ? { ...c, shared: shared }
          : c
      )
    )

    setIsUpdatingCard(true)
    try {
      await updateChefCard(card.id, {
        shared: shared
      })

    } catch (error) {
      // Rollback
      setCards(prev =>
        prev.map(c =>
          c.id === card.id
            ? { ...c, shared: card.shared }
            : c
        )
      )

      console.error('Failed to update sharing:', error)
      setToast('Unable to update sharing. Please try again.')
    } finally {
      setIsUpdatingCard(false)
    }
  }

  // Generate Meal Suggestions
  async function generate() {
    if (isGenerating) return

    if (!picked.length) {
      setToast('Add something to your wok first.')
      return
    }

    setIsGenerating(true)
    try {
      const suggestedMeals = await findMealSuggestions(
        picked,
        staples,
        preferences,
        pantry,
      )

      generationRef.current = setTimeout(() => {
        setRecipeIndex(null)
        setMeals(suggestedMeals)
        setIsGenerating(false)
      }, 950)
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Try a different combination.')
      setIsGenerating(false)
    }
  }

  // On complete cooking callback
  async function onCompleteCooking(meal: Meal) {
    const result = await consumeMealIngredients(meal, pantry)
    setPantry(result.pantry)

    setSelected([])
    setCooking(null)
    setFinished({ ...meal, rescued: result.rescued })
  }

  // Add new pantry item entry
  async function addPantryItem(e: React.FormEvent) {
    e.preventDefault()

    if (isAddingPantry) return
    if (!addName.trim()) return

    setIsAddingPantry(true)
    try {
      const cleanName = addName.trim()
      const newItem = await createPantryItem(
        {
          name: cleanName,
          localName: 'Added by you',
          grams: addGrams,
          days: addDays,
          category: initialData.categories.find((item) => item.id === addCategoryId)!,
          icon: ingredientImageForName(cleanName),
        },
      )
      setPantry((prev) => [
        ...prev,
        newItem,
      ])

      setAddName('')
      setModal(null)
      setCategory('all')
      setSearch('')
      setToast('Ingredient added to your fridge.')
    } catch (error) {
      setToast(
        error instanceof Error
          ? error.message
          : 'Could not add this ingredient. Please try again.',
      )
    } finally {
      setIsAddingPantry(false)
    }
  }

  function startEditingPantryItem(item: PantryItem) {
    setEditingPantryItem(item)
    setEditGrams(item.grams)
    setEditDays(item.days)
    setEditCategoryId(item.category.id)
  }

  async function savePantryItemEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingPantryItem || isSavingPantryEdit) return
    const categoryOption = initialData.categories.find((item) => item.id === editCategoryId)
    if (!categoryOption) {
      setToast('Choose a category for this ingredient.')
      return
    }

    setIsSavingPantryEdit(true)
    try {
      const result = await updatePantryItem(editingPantryItem.id, {
        grams: editGrams,
        days: editDays,
        category: categoryOption,
      })
      if (!result.ok) {
        setToast(result.error)
        return
      }
      setPantry((current) => current.map((item) => item.id === result.item.id ? result.item : item))
      if (result.item.grams === 0) {
        setSelected((current) => current.filter((id) => id !== result.item.id))
      }
      setEditingPantryItem(null)
      setToast(`${result.item.name} updated.`)
    } catch {
      setToast('Could not update this pantry item.')
    } finally {
      setIsSavingPantryEdit(false)
    }
  }

  async function confirmDeletePantryItem() {
    if (!deleteTarget || isDeletingPantryItem) return
    setIsDeletingPantryItem(true)
    try {
      const result = await deletePantryItem(deleteTarget.id)
      if (!result.ok) {
        setToast(result.error)
        return
      }
      setPantry((current) => current.filter((item) => item.id !== deleteTarget.id))
      setSelected((current) => current.filter((id) => id !== deleteTarget.id))
      setToast(`${deleteTarget.name} removed from your fridge.`)
      setDeleteTarget(null)
    } catch {
      setToast('Could not remove this pantry item.')
    } finally {
      setIsDeletingPantryItem(false)
    }
  }

  // View chef card from community feed
  function openCommunityMeal(card: ChefCard) {
    // Community recipes are previews; no inventory is deducted for ingredients you don't own.
    const adjusted = {
      ...card.meal,
      id: `remix-${Date.now()}`,
      uses: card.meal.uses.map((use) => {
        const item = pantry.find(
          (i) => i.name.toLowerCase() === use.name.toLowerCase() && i.grams > 0,
        )
        return {
          ...use,
          id: item?.id ?? `not-owned-${use.icon}`,
          grams: use.grams,
        }
      }),
      steps: [...card.meal.steps],
    }

    adjusted.rescued = calculateMealConsumption(adjusted, pantry).rescued
    if (card.note)
      adjusted.steps = [
        ...adjusted.steps.slice(0, -1),
        {
          ...adjusted.steps[adjusted.steps.length - 1],
          instruction: `${adjusted.steps[adjusted.steps.length - 1].instruction} Chef’s personal remix: ${card.note}`,
        },
      ]

    setRecipeIndex(0)
    setMeals([adjusted])
  }

  // Open receipt scanner
  function openReceiptScanner() {
    setReceiptText('')
    setReceiptItems([])
    setReceiptChosen([])

    setReceiptPreview('')
    setReceiptFileName('')
    setReceiptStage('start')
    setModal('receipt')
  }

  // Extract receipt text only; grocery matching happens after the user requests it.
  async function onFileChange(e: ChangeEvent<HTMLInputElement>) {
    if (isScanning) return

    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith('image/')) {
      setToast('Choose an image file.')
      return
    }

    if (file.size > 10 * 1024 * 1024) {
      setToast('Please choose an image under 10MB.')
      return
    }

    setReceiptPreview(URL.createObjectURL(file))
    setReceiptFileName(file.name)
    setReceiptText('')
    setReceiptItems([])
    setReceiptChosen([])

    setIsScanning(true)
    try {
      const data = await scanReceipt(file)

      setReceiptText(data.text)
      if (!data.text.trim()) setToast('No readable receipt text found. Try a clearer photo.')

    } catch (error) {
      setToast(
        error instanceof Error ? error.message : 'Failed to scan receipt.',
      )
      setReceiptStage('start')
    } finally {
      setIsScanning(false)
    }
  }

  // View items obtained from receipt parse
  async function reviewReceiptItems() {
    if (isMatchingReceipt) return
    if (!receiptText.trim()) {
      setToast('Upload a receipt or enter its text first.')
      return
    }

    setIsMatchingReceipt(true)
    try {
      const items = await matchReceiptText(receiptText)
      if (!items.length) {
        setReceiptItems([])
        setReceiptChosen([])
        setToast('No grocery items found in that receipt text.')
        return
      }
      setReceiptItems(items)
      setReceiptChosen(items.map((item) => item.id))
      setReceiptStage('review')
    } catch (error) {
      setToast(error instanceof Error ? error.message : 'Failed to match receipt groceries.')
    } finally {
      setIsMatchingReceipt(false)
    }
  }

  // Stock up receipt items
  async function handleStockReceiptItems() {
    if (isStocking) return

    const incoming = receiptItems.filter(
      item => receiptChosen.includes(item.id)
    )
    if (!incoming.length) {
      setToast('Select at least one item.')
      return
    }

    setIsStocking(true)
    try {
      const updatedPantry = await stockReceiptItems(incoming)
      setPantry(updatedPantry)
      void fetch('/api/ingredient-images/process', { method: 'POST' }).catch(() => {})

      setReceiptStage('done')
      setToast(
        `${incoming.length} groceries added to your fridge.`
      )
    } catch (error) {
      console.error(error)
      setToast('Failed to stock up. Please try again.')
    } finally {
      setIsStocking(false)
    }
  }

  return (
    <div className="min-h-screen bg-cream font-sans text-ink">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[216px] flex-col border-r border-line bg-[#f7f8f2] px-5 py-8 lg:flex">
        <Brand />
        <div className="mb-4 mt-12 px-3 text-[9px] font-bold uppercase tracking-[2px] text-muted">
          A little kitchen magic
        </div>
        <nav aria-label="Main navigation" className="space-y-2">
          {(
            [
              { title: 'My Kitchen', icon: Refrigerator },
              { title: 'Community Fridge', icon: Users },
              { title: 'Chef Passport', icon: Trophy },
              { title: 'Saved recipes', icon: Bookmark },
            ] as const
          ).map((item) => (
            <button
              key={item.title}
              onClick={() => setView(item.title)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-3 text-[11px] font-medium ${view === item.title ? 'bg-forest text-white shadow-sm' : 'text-[#838a7a] hover:bg-sage-light'}`}
            >
              <item.icon size={17} strokeWidth={1.6} />
              {item.title}
              {item.title === 'Saved recipes' && saved.length > 0 && (
                <span className="ml-auto rounded bg-white/20 px-1.5 text-[9px]">
                  {saved.length}
                </span>
              )}
              {view === item.title && (
                <span className="ml-auto size-1.5 rounded-full bg-[#e1b977]" />
              )}
            </button>
          ))}
        </nav>
        <div className="mt-auto">
          <div className="relative mb-6 overflow-hidden rounded-2xl border border-[#e0e5d5] bg-[#eef1e4] px-4 pb-4 pt-5">
            <Sprout size={25} strokeWidth={1.4} className="mb-3 text-forest" />
            <p className="font-display text-sm font-bold leading-relaxed">
              Small saves.
              <br />
              Big difference.
            </p>
            <p className="mt-2 text-[10px] leading-relaxed text-muted">
              {cards.length
                ? `You’ve given ${totalRescued}g of food a delicious second chance.`
                : 'Your next good meal could be a little kinder to the planet.'}
            </p>
            <button
              onClick={() => setView('Chef Passport')}
              className="mt-4 flex items-center gap-2 text-[10px] font-semibold text-forest"
            >
              See your impact
              <ArrowRight size={13} />
            </button>
            <Leaf
              size={65}
              strokeWidth={0.7}
              className="absolute -right-4 -top-2 -rotate-12 text-[#d6dfc8]"
            />
          </div>
          <button
            onClick={() => setModal('help')}
            className="flex items-center gap-3 px-3 py-3 text-[11px] text-muted"
          >
            <CircleHelp size={16} />
            How it works
          </button>
          <div className="my-4 border-t border-line" />
          <button
            onClick={() => setModal('profile')}
            className="flex w-full items-center gap-3 px-1"
          >
            <span className="grid size-9 place-items-center rounded-full bg-[#efdfc7] font-display text-sm font-bold text-[#91734f]">
              {displayInitial}
            </span>
            <span className="text-left">
              <strong className="block text-[11px] font-semibold">{displayName}’s kitchen</strong>
              <span className="text-[9px] text-muted">Your DapurMate profile</span>
            </span>
            <ChevronDown size={13} className="ml-auto text-muted" />
          </button>
        </div>
      </aside>
      <div className="lg:ml-[216px]">
        <header className="mx-auto flex h-[87px] max-w-[1460px] items-center justify-between px-5 sm:px-9 xl:px-11">
          <div className="lg:hidden">
            <Brand />
          </div>
          <div className="hidden items-center gap-2 text-[10px] text-muted lg:flex">
            <span>Your little corner of the kitchen</span>
            <ChevronRight size={12} />
            <span className="font-medium text-forest">{view}</span>
          </div>
          <div className="flex items-center gap-4 sm:gap-5">
            <button
              onClick={() => setModal('help')}
              className="flex items-center gap-1.5 rounded-full border border-[#e1e6d6] bg-[#f1f4e9] px-2.5 py-1.5 text-[9px] font-medium text-[#7a8a61]"
            >
              <span className="size-1.5 rounded-full bg-[#9aae77]" />
              Kitchen guide
            </button>
            <span className="hidden h-5 border-l border-line sm:block" />
            <button
              onClick={() => setModal('notifications')}
              aria-label="Fridge notifications"
              className="relative text-[#7b8472]"
            >
              <Bell size={18} strokeWidth={1.5} />
              {urgent.length > 0 && (
                <span className="absolute right-0 top-0 size-1.5 rounded-full border border-cream bg-orange" />
              )}
            </button>
            <button
              onClick={() => setModal('profile')}
              aria-label={`${displayName}’s profile`}
              className="hidden size-8 place-items-center rounded-full bg-[#efdfc7] text-xs font-semibold text-[#91734f] sm:grid"
            >
              {displayInitial}
            </button>
          </div>
        </header>
        <nav
          className="no-scrollbar mx-5 mb-5 flex gap-1 overflow-x-auto rounded-xl border border-line bg-white p-1 lg:hidden"
          aria-label="Mobile navigation"
        >
          {(['My Kitchen', 'Community Fridge', 'Chef Passport', 'Saved recipes'] as View[]).map(
            (title) => (
              <button
                key={title}
                onClick={() => setView(title)}
                className={`shrink-0 rounded-lg px-3 py-2.5 text-[10px] ${view === title ? 'bg-forest text-white' : 'text-muted'}`}
              >
                {title}
              </button>
            ),
          )}
        </nav>
        <main className="mx-auto max-w-[1460px] px-5 pb-6 sm:px-9 xl:px-11">
          {view === 'My Kitchen' ? (
            <>
              <div className="mb-7 flex flex-wrap items-end justify-between gap-4 pt-2">
                <div>
                  <h1 className="flex items-center gap-3 font-display text-[32px] font-bold tracking-[-1.1px] sm:text-[36px]">
                    Your fridge
                    <span className="grid size-10 place-items-center rounded-xl bg-sage-light">
                      <Refrigerator size={23} strokeWidth={1.5} className="text-sage" />
                    </span>
                  </h1>
                  <p className="mt-2 text-xs leading-6 text-muted">
                    Pick what you have. Let’s make something good.
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={openReceiptScanner} className={`${primaryButton} !rounded-lg`}>
                    <ScanLine size={15} />
                    Scan a receipt
                    <Plus size={13} className="ml-1" />
                  </button>
                </div>
              </div>
              <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_310px] xl:grid-cols-[minmax(0,1fr)_340px] 2xl:grid-cols-[minmax(0,1fr)_370px]">
                <section className="min-w-0">
                  <div className="mb-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-lg font-bold tracking-[-.4px]">
                        Your ingredients
                      </h2>
                      <span className="rounded-md bg-[#edf0e5] px-2 py-1 text-[10px] text-[#87936f]">
                        {pantry.length} items
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        aria-label="Search ingredients"
                        onClick={() => setSearchOpen(!searchOpen)}
                        className={`grid size-7 place-items-center rounded-full text-muted hover:bg-sage-light ${searchOpen ? 'bg-sage-light' : ''}`}
                      >
                        <Search size={15} />
                      </button>
                      <button
                        onClick={() => setModal('add')}
                        className="flex items-center gap-1 text-[11px] font-semibold text-forest"
                      >
                        <Plus size={13} />
                        Add item
                      </button>
                    </div>
                  </div>
                  <div className="mb-4 flex items-center gap-2 rounded-lg border border-[#f0dfcf] bg-[#fbf0e6] px-3 py-2.5">
                    <span className="grid size-5 shrink-0 place-items-center rounded-full bg-[#efd9c4]">
                      <Flame size={11} className="text-[#b18358]" />
                    </span>
                    <p className="text-[9px] text-[#aa8b6b]">
                      <strong className="font-semibold">
                        {urgent.length
                          ? `${urgent.length} ingredients need a little love.`
                          : 'Your fridge is looking fresh.'}
                      </strong>{' '}
                      {urgent.length
                        ? 'Let’s use them before we lose them.'
                        : 'A good meal is waiting to happen.'}
                    </p>
                    <button
                      onClick={() => {
                        setCategory('use-soon')
                        setSelected(urgent.map((i) => i.id))
                        if (sound) playKitchenSound('sizzle')
                      }}
                      aria-label="Select all expiring ingredients"
                      className="ml-auto text-[#ad8a64]"
                    >
                      <ArrowRight size={14} />
                    </button>
                  </div>
                  {searchOpen && (
                    <div className="mb-3 flex items-center gap-2 rounded-lg border border-line bg-white px-3">
                      <Search size={14} className="text-muted" />
                      <input
                        autoFocus
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Find something in your fridge..."
                        className="min-w-0 flex-1 py-2.5 text-xs outline-none"
                        aria-label="Search fridge"
                      />
                      <button
                        onClick={() => {
                          setSearch('')
                          setSearchOpen(false)
                        }}
                        aria-label="Close ingredient search"
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                  <div className="no-scrollbar mb-4 flex gap-1.5 overflow-auto">
                    {[
                      { id: 'all', label: 'All items' },
                      { id: 'use-soon', label: 'Use soon' },
                      ...initialData.categories.map((item) => ({ id: item.id, label: item.name })),
                    ].map(({ id, label }) => (
                      <button
                        key={id}
                        onClick={() => setCategory(id)}
                        className={`flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[9px] ${category === id ? 'border-forest bg-forest text-white' : 'border-line bg-white text-muted hover:border-[#b8c7aa]'}`}
                      >
                        {id === 'use-soon' && <Clock3 size={10} />}
                        {label}
                        {id === 'use-soon' && (
                          <span
                            className={`ml-0.5 rounded-full px-1 text-[7px] ${category === id ? 'bg-white/20' : 'bg-[#f2e9dc] text-[#ac916d]'}`}
                          >
                            {urgent.length}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                    {displayedItems.map((item) => {
                      const isSelected = selected.includes(item.id)
                      const isUrgent = item.grams > 0 && item.days <= 2
                      return (
                        <div
                          key={item.id}
                          className={`group relative overflow-hidden rounded-2xl border bg-gradient-to-br from-white via-white to-[#f7f8f1] shadow-[0_2px_10px_rgba(44,62,36,0.04)] transition-all hover:-translate-y-0.5 hover:border-[#c7d2b9] hover:shadow-[0_10px_24px_rgba(44,62,36,0.09)] ${isUrgent ? 'urgent-card' : ''} ${isSelected ? 'border-[#80916b] ring-2 ring-[#80916b]/20' : 'border-[#e7e9de]'}`}
                        >
                          <button
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData('text/plain', item.id)
                              e.dataTransfer.effectAllowed = 'copy'
                            }}
                            onClick={() => selectItem(item.id)}
                            disabled={item.grams <= 0}
                            aria-pressed={isSelected}
                            className="flex min-h-[158px] w-full flex-col items-stretch p-4 text-left disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest/40"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#edf3e5] px-2.5 py-1 text-[9px] font-semibold text-[#72845d]">
                                <Sparkles size={11} strokeWidth={1.8} />
                                {item.category.name}
                              </span>
                              <span className={`grid size-7 shrink-0 place-items-center rounded-full transition-colors ${isSelected ? 'bg-forest text-white' : 'bg-white text-[#a0aa92] ring-1 ring-[#e4e8dd] group-hover:text-forest'}`}>
                                {isSelected ? <Check size={14} strokeWidth={2.5} /> : <Plus size={14} />}
                              </span>
                            </div>
                            <div className="mt-4 min-w-0">
                              <h3 className="truncate font-display text-[15px] font-bold leading-tight tracking-[-.3px] text-[#30392d]">{item.name}</h3>
                              {item.localName && item.localName.toLowerCase() !== item.name.toLowerCase() && (
                                <p className="mt-1 truncate text-[10px] text-[#929986]">{item.localName}</p>
                              )}
                            </div>
                            <div className="mt-auto flex items-end justify-between gap-2 border-t border-[#e9ece3] pt-3">
                              <div>
                                <p className="text-[8px] font-medium uppercase tracking-[.12em] text-[#a2a895]">In your fridge</p>
                                <p className="mt-0.5 text-sm font-bold tabular-nums text-[#56634a]">{item.grams}<span className="ml-0.5 text-[10px] font-medium text-[#929986]">g</span>{item.grams === 0 && <span className="ml-1.5 text-[8px] font-semibold text-[#a16d59]">Out of stock</span>}</p>
                              </div>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-1 text-[9px] font-semibold ${isUrgent ? 'bg-[#fbefe4] text-[#ad7956]' : 'bg-[#f1f4ea] text-[#81906b]'}`}>
                                <Clock3 size={10} />
                                {item.days <= 0 ? 'Use today' : `${item.days}d left`}
                              </span>
                            </div>
                          </button>
                          <div className="flex items-center justify-end gap-1 border-t border-[#e9ece3] px-3 py-2">
                            <button
                              type="button"
                              onClick={() => startEditingPantryItem(item)}
                              aria-label={`Edit ${item.name}`}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-[10px] font-medium text-[#72845d] transition hover:bg-[#edf3e5]"
                            >
                              <Pencil size={12} />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              aria-label={`Remove ${item.name}`}
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-lg px-2.5 text-[10px] font-medium text-[#a16d59] transition hover:bg-[#fbefe9]"
                            >
                              <Trash2 size={12} />
                              Remove
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                  {!displayedItems.length && (
                    <div className="grid min-h-52 place-items-center rounded-xl border border-dashed border-line p-6 text-center">
                      <div>
                        <Refrigerator size={28} className="mx-auto mb-3 text-sage" />
                        <p className="font-display text-sm font-semibold">
                          A little room for something fresh.
                        </p>
                        <p className="mt-2 text-xs text-muted">
                          Try another filter or add something to your fridge.
                        </p>
                        <button
                          className="mt-4 text-xs font-semibold text-forest"
                          onClick={() => {
                            setCategory('all')
                            setSearch('')
                          }}
                        >
                          Show all ingredients
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="mt-5 rounded-xl border border-[#e7e9de] bg-[#f6f7f0] p-4">
                    <div className="mb-1 flex items-center gap-2">
                      <CookingPot size={14} className="text-[#8b9974]" />
                      <h4 className="text-[10px] font-semibold">
                        The Malaysian kitchen starter pack
                      </h4>
                      <span className="ml-auto text-[8px] text-muted">Got these?</span>
                    </div>
                    <p className="ml-[22px] text-[8px] text-muted">
                      The everyday heroes you don’t need to scan.
                    </p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {defaultStaples.map((s) => (
                        <button
                          key={s}
                          aria-pressed={staples.includes(s)}
                          onClick={() =>
                            setStaples((prev) =>
                              prev.includes(s) ? prev.filter((i) => i !== s) : [...prev, s],
                            )
                          }
                          className={`flex items-center gap-1 rounded-md border px-2 py-1.5 text-[8px] ${staples.includes(s) ? 'border-[#d4ddc6] bg-[#eaf0df] text-[#7d8c65]' : 'border-line bg-white text-muted'}`}
                        >
                          {staples.includes(s) ? <Check size={10} /> : <Plus size={10} />}
                          {s}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="mt-3 flex items-center justify-center gap-1.5 text-[8px] text-[#aaa994]">
                    <ShieldCheck size={11} />
                    Use-by dates are rough estimates. Check food before cooking.
                  </p>
                </section>
                <section className="overflow-hidden rounded-[18px] border border-[#e1e6d7] bg-white">
                  <div className="flex items-center justify-between px-5 pt-5">
                    <div className="flex items-center gap-2">
                      <CookingPot size={17} strokeWidth={1.6} />
                      <h3 className="font-display text-[15px] font-bold tracking-[-.4px]">
                        Your little wok of possibilities
                      </h3>
                    </div>
                    <button
                      onClick={() => {
                        setSound(!sound)
                        if (!sound) playKitchenSound('sizzle')
                      }}
                      aria-label={sound ? 'Mute kitchen sounds' : 'Enable kitchen sounds'}
                      className="text-[#9ca68a]"
                    >
                      {sound ? <Volume2 size={14} /> : <VolumeX size={14} />}
                    </button>
                  </div>
                  <p className="px-5 pt-1 text-[9px] text-muted">
                    Tap or drag ingredients in. We’ll take it from here.
                  </p>
                  <div
                    onDragOver={(e) => {
                      e.preventDefault()
                      setDragOver(true)
                    }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault()
                      setDragOver(false)
                      const id = e.dataTransfer.getData('text/plain')
                      if (pantry.some((i) => i.id === id)) selectItem(id, true)
                    }}
                    className={`relative mx-4 mt-4 flex min-h-[200px] flex-col items-center rounded-xl border border-dashed px-3 pb-3 transition-colors ${dragOver ? 'border-forest bg-[#e9f0df]' : 'border-[#dfe5d4] bg-[#f5f7ee]'}`}
                  >
                    <div className="absolute left-3 top-3 flex items-center gap-1.5 text-[8px] text-[#8e9d76]">
                      <span
                        className={`size-1 rounded-full ${picked.length ? 'bg-[#9eae7d]' : 'bg-[#c8cfb9]'}`}
                      />
                      {picked.length
                        ? 'A little magic in the making'
                        : 'Your next meal starts here'}
                    </div>
                  <WokArt active={picked.length > 0} fullness={wokFillPercent}>
                      {picked.slice(0, 4).map((i, index) => (
                        <motion.span
                          initial={{ y: -18, opacity: 0, scale: 0.75, rotate: index % 2 ? 7 : -7 }}
                          animate={{ y: 0, opacity: 1, scale: 1, rotate: index % 2 ? 3 : -3 }}
                          transition={{ type: 'spring', stiffness: 300, damping: 18, delay: index * 0.06 }}
                          key={i.id}
                          className="max-w-full"
                        >
                          <span className={`flex max-w-[96px] items-center gap-1 truncate rounded-full border border-white/70 px-2.5 py-1.5 font-display text-[10px] font-semibold tracking-[-.1px] text-[#354334] shadow-[0_3px_8px_rgba(0,0,0,0.2)] ring-1 ring-black/5 ${['bg-[#f5e5b7]', 'bg-[#dbe7c4]', 'bg-[#f2d9c3]', 'bg-[#d9e6e5]'][index]}`}>
                            <Sparkles size={9} className="shrink-0 text-[#9b8150]" />
                            {i.name}
                          </span>
                        </motion.span>
                      ))}
                    </WokArt>
                    <div className="-mt-3 flex min-h-6 flex-wrap items-center justify-center gap-1">
                      {picked.length ? (
                        picked.map((i) => (
                          <button
                            key={i.id}
                            onClick={() => selectItem(i.id)}
                            className="flex items-center gap-1 rounded-full border border-[#dfe5d4] bg-white/90 px-2 py-1 text-[8px] text-[#83906d]"
                          >
                            {i.name}
                            <X size={9} />
                          </button>
                        ))
                      ) : (
                        <span className="text-[10px] text-[#9da68c]">
                          A good meal starts with one ingredient.
                        </span>
                      )}
                    </div>
                    {picked.length > 0 && (
                      <p aria-live="polite" className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#fffaf0] px-3 py-1 font-editorial text-[10px] italic text-[#8a7655] shadow-sm ring-1 ring-[#efe5d0]">
                        <Sparkles size={10} className="text-[#c5a45f]" />
                        {picked.length === 1
                          ? `${picked[0].name} is in the wok!`
                          : `${picked.length} ingredients are in the mix!`}
                        <Sparkles size={10} className="text-[#c5a45f]" />
                      </p>
                    )}
                    <div className="mt-2 w-full max-w-[230px] rounded-xl border border-white/80 bg-white/75 px-3 py-2 shadow-sm">
                      <div className="mb-1.5 flex items-center justify-between text-[9px]">
                        <span className="inline-flex items-center gap-1 font-medium text-[#72805f]">
                          <Flame size={11} className={wokFillPercent ? 'text-[#d99355]' : 'text-[#aab19c]'} />
                          Wok fullness
                        </span>
                        <span className="font-semibold tabular-nums text-[#687553]">{wokFillPercent}%</span>
                      </div>
                      <div
                        role="progressbar"
                        aria-label="Wok fullness"
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={wokFillPercent}
                        aria-valuetext={`${wokFillPercent}% full`}
                        className="h-2 overflow-hidden rounded-full bg-[#e8ecdf]"
                      >
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#a7bc83] via-[#d8b66d] to-[#e58c52] transition-[width] duration-500 ease-out"
                          style={{ width: `${wokFillPercent}%` }}
                        />
                      </div>
                      <p className="mt-1.5 text-center text-[8px] text-[#939b84]">
                        {wokFillPercent >= 80 ? 'Hearty and full — give it a gentle stir!' : wokFillPercent > 0 ? 'A little more in the mix?' : 'Add ingredients to start the simmer.'}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center justify-between px-5 py-3">
                    <span className="text-[9px] text-muted">
                      <strong className="font-semibold text-forest">
                        {picked.length} ingredients
                      </strong>{' '}
                      in your wok
                    </span>
                    <button
                      onClick={() => setSelected([])}
                      className="text-[8px] text-[#a3a793] underline underline-offset-2"
                    >
                      Clear wok
                    </button>
                  </div>
                  <div className="mx-5 border-t border-[#eef0e8]" />
                  <div className="px-5 pb-4 pt-4">
                    <div className="mb-3 flex items-center gap-1.5 text-[9px] font-semibold">
                      <Sparkles size={12} className="text-[#b8a279]" />A little more you
                    </div>
                    <div className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-cream px-3 py-3">
                      <div>
                        <label
                          htmlFor="meal-servings"
                          className="flex items-center gap-1.5 text-[11px] font-medium text-forest"
                        >
                          <Users size={14} />
                          Servings
                        </label>
                        <p className="mt-1 text-[8px] text-muted">How many are we cooking for?</p>
                      </div>
                      <div
                        role="group"
                        aria-label="Adjust servings"
                        className="flex items-center gap-2"
                      >
                        <button
                          type="button"
                          aria-label="Decrease servings"
                          disabled={preferences.servings <= 1}
                          onClick={async () =>
                            await handlePreferenceUpdate({
                              servings: Math.max(1, preferences.servings - 1)
                            })
                          }
                          className="grid size-8 place-items-center rounded-full border border-line bg-white text-forest hover:border-sage disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Minus size={14} />
                        </button>
                        <output
                          id="meal-servings"
                          aria-live="polite"
                          className="min-w-5 text-center font-display text-base font-bold tabular-nums"
                        >
                          {preferences.servings}
                        </output>
                        <button
                          type="button"
                          aria-label="Increase servings"
                          disabled={preferences.servings >= 8}
                          onClick={async () =>
                            await handlePreferenceUpdate({
                              servings: Math.max(1, preferences.servings + 1)
                            })
                          }
                          className="grid size-8 place-items-center rounded-full border border-line bg-white text-forest hover:border-sage disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                    <Preference
                      label="Max time"
                      icon={<Clock3 size={12} />}
                      options={['10 mins', '15 mins', '25 mins']}
                      value={`${preferences.time} mins`}
                      onChange={async (value) =>
                        await handlePreferenceUpdate({
                          time: parseInt(value)
                        })
                      }
                    />
                    <Preference
                      label="Spice level"
                      icon={<Flame size={12} />}
                      options={['Mild', 'Medium', 'Pedas']}
                      value={preferences.spice}
                      onChange={async (value) =>
                        await handlePreferenceUpdate({
                          spice: value
                        })
                      }
                    />
                    <Preference
                      label="Equipment"
                      icon={<CookingPot size={12} />}
                      options={['Wok / Stove', 'Air Fryer', 'Rice Cooker']}
                      value={preferences.equipment}
                      onChange={(value) =>
                        handlePreferenceUpdate({
                          equipment: value
                        })
                      }
                    />
                    {hasProteinSelected && preferences.time < 25 && (
                      <div role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-[#efd4b9] bg-[#fff6eb] px-3 py-2.5 text-[9px] leading-5 text-[#946b46]">
                        <AlertTriangle size={14} className="mt-0.5 shrink-0" />
                        <span>Protein is in your wok and your time limit is under 25 minutes. Review the recipe steps and allow enough time to cook it through.</span>
                      </div>
                    )}
                    <button
                      onClick={generate}
                      disabled={!picked.length || isGenerating}
                      className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-orange py-3.5 text-[11px] font-semibold text-white shadow-[0_4px_10px_#d98b4520] hover:bg-[#cf8242] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <Sparkles size={15} className={isGenerating ? 'animate-pulse' : ''} />
                      {isGenerating ? 'A little kitchen magic…' : 'Find my next meal'}
                      {!isGenerating && <ArrowRight size={14} className="ml-2" />}
                    </button>
                  </div>
                </section>
              </div>
              <section className="mt-8">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <div>
                    <div className="mb-1 text-[8px] font-semibold uppercase tracking-[1.4px] text-[#a0a78f]">
                      From one kitchen to another
                    </div>
                    <h2 className="font-display text-[18px] font-bold tracking-[-.5px]">
                      Good things are cooking nearby.
                    </h2>
                  </div>
                  <button
                    onClick={() => setView('Community Fridge')}
                    className="flex items-center gap-1 text-[9px] font-medium text-[#86956d]"
                  >
                    Explore the fridge
                    <ArrowRight size={12} />
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {feedCards.slice(0, 2).map((card) => (
                    <CommunityPreview
                      card={card}
                      key={card.id}
                      onOpen={() => openCommunityMeal(card)}
                    />
                  ))}
                </div>
              </section>
            </>
          ) : view === 'Community Fridge' ? (
            <section>
              <PageHeading
                eyebrow="GOOD FOOD TASTES BETTER SHARED"
                title="The Community Fridge"
                subtitle="Real kitchens. Personal remixes. A little inspiration from each other."
              />
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap gap-2">
                  {['All remixes', 'Cabbage', 'Tofu', 'Kangkung', 'Eggs'].map((f) => (
                    <button
                      key={f}
                      onClick={() => setCommunityFilter(f)}
                      className={`rounded-full border px-4 py-2 text-xs ${communityFilter === f ? 'border-forest bg-forest text-white' : 'border-line bg-white text-muted'}`}
                    >
                      {f === 'Tofu' ? 'Tauhu' : f}
                    </button>
                  ))}
                </div>
                <span className="rounded-full bg-[#f0eddf] px-3 py-1.5 text-[9px] text-[#a59473]">
                  Recipes from other kitchens
                </span>
              </div>
              <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-3">
                {filteredFeed.map((card) => (
                  <div key={card.id} className="rounded-2xl border border-line bg-white p-5">
                    <div className="mb-4 flex items-center gap-2">
                      <span className="grid size-8 place-items-center rounded-full bg-[#eee5d5] text-xs text-[#9b815d]">
                        {card.chef[0]}
                      </span>
                      <div>
                        <p className="text-xs font-semibold">{card.chef}</p>
                        <p className="text-[9px] text-muted">
                          {card.date === 'Sample Chef Card' ? 'Community cook' : 'From your kitchen'}
                        </p>
                      </div>
                    </div>
                    <div className="mb-4 flex h-32 items-center justify-center rounded-xl bg-[#f4f5ed]">
                      {card.meal.uses.slice(0, 3).map((i) => (
                        <Food icon={i.icon} name={i.name} key={i.id} className="size-28" />
                      ))}
                    </div>
                    <h3 className="font-display text-lg font-bold tracking-tight">
                      {card.meal.title}
                    </h3>
                    <p className="my-3 text-xs leading-6 text-muted">
                      “{card.note || 'A little pantry magic, made by me.'}”
                    </p>
                    <div className="mb-5 flex gap-3 text-[10px] text-sage">
                      <span>{card.meal.rescued}g rescued</span>
                      <span>RM {card.meal.savings.toFixed(2)} est. saved</span>
                    </div>
                    <button
                      onClick={() => openCommunityMeal(card)}
                      className={`${primaryButton} w-full`}
                    >
                      Cook their remix
                      <ArrowRight size={14} />
                    </button>
                  </div>
                ))}
              </div>
              {!filteredFeed.length && (
                <Empty
                  icon={<Users size={30} />}
                  title="A little room for your remix"
                  text="No Chef Cards match this ingredient yet. Yours could be the first."
                  action={() => setView('My Kitchen')}
                  button="Back to your kitchen"
                />
              )}
            </section>
          ) : view === 'Chef Passport' ? (
            <section>
              <PageHeading
                eyebrow="NO STREAKS. JUST SMALL, GOOD THINGS."
                title="Your Chef Passport"
                subtitle="Every little rescue counts. And you can always pick up where you left off."
              />
              <div className="grid gap-4 sm:grid-cols-3">
                {[
                  {
                    label: 'Food given a second chance',
                    value: `${totalRescued >= 1000 ? (totalRescued / 1000).toFixed(2) : totalRescued}${totalRescued >= 1000 ? 'kg' : 'g'}`,
                    icon: Leaf,
                  },
                  {
                    label: 'Estimated savings vs. delivery',
                    value: `RM ${totalSavings.toFixed(2)}`,
                    icon: Heart,
                  },
                  { label: 'Meals made by you', value: cards.length.toString(), icon: ChefHat },
                ].map((item) => (
                  <div key={item.label} className="rounded-2xl border border-line bg-white p-6">
                    <item.icon size={22} className="mb-5 text-sage" />
                    <strong className="font-display text-3xl font-bold tracking-tight">
                      {item.value}
                    </strong>
                    <p className="mt-2 text-xs text-muted">{item.label}</p>
                  </div>
                ))}
              </div>
              <h3 className="mb-4 mt-9 font-display text-xl font-bold">
                Little milestones. Big heart.
              </h3>
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    title: 'First Rescue',
                    text: 'Cook and mint your first Chef Card.',
                    unlocked: cards.length > 0,
                    icon: Sprout,
                  },
                  {
                    title: 'RM 50 Club',
                    text: 'Save an estimated RM 50 on delivery.',
                    unlocked: totalSavings >= 50,
                    icon: Trophy,
                  },
                  {
                    title: 'Wok Alchemist',
                    text: 'Turn ingredients into 5 good meals.',
                    unlocked: cards.length >= 5,
                    icon: Sparkles,
                  },
                ].map((badge) => (
                  <div
                    key={badge.title}
                    className={`rounded-2xl border p-5 ${badge.unlocked ? 'border-[#d6dfc6] bg-[#edf2e4]' : 'border-line bg-[#f5f5ee]'}`}
                  >
                    <badge.icon
                      size={29}
                      className={`mb-4 ${badge.unlocked ? 'text-sage' : 'text-[#c6c9b9]'}`}
                    />
                    <h4 className="text-sm font-semibold">{badge.title}</h4>
                    <p className="mb-3 mt-2 text-[10px] text-muted">{badge.text}</p>
                    <span
                      className={`text-[8px] font-semibold uppercase tracking-widest ${badge.unlocked ? 'text-sage' : 'text-[#b2b6a4]'}`}
                    >
                      {badge.unlocked ? 'Earned, not rushed' : 'Whenever you’re ready'}
                    </span>
                  </div>
                ))}
              </div>
              <h3 className="mb-4 mt-9 font-display text-xl font-bold">Your recipe receipts</h3>
              {cards.length ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  {cards.map((card) => (
                    <div className="rounded-xl border border-line bg-white p-5" key={card.id}>
                      <span className="font-mono text-[9px] text-muted">
                        {new Date(card.date).toLocaleDateString('en-MY')}
                      </span>
                      <h4 className="my-2 font-display font-bold">{card.meal.title}</h4>
                      <p className="mb-4 text-xs text-muted">
                        {card.note || 'My little pantry rescue.'}
                      </p>
                      <div className="flex items-center justify-between">
                        <button
                          disabled={isUpdatingCard}
                          onClick={async () => { await handleToggleCardShared(card) }}
                          className="flex items-center gap-1.5 text-[10px] text-sage"
                        >
                          <Users size={13} />
                          {isUpdatingCard
                            ? "Updating..."
                            : card.shared
                              ? "In local community feed"
                              : "Add to local community feed"}
                        </button>
                        <button
                          disabled={isExporting}
                          onClick={() => {
                            if (isExporting) return
                            setIsExporting(true)

                            try {
                              downloadCard(card, setToast)
                            } finally {
                              setIsExporting(false)
                            }
                          }}
                          aria-label={`Download Chef Card for ${card.meal.title}`}
                          className="text-sage"
                        >
                          {isExporting ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <Download size={16} />
                          )}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={<CookingPot size={30} />}
                  title="Your first good meal is a story worth keeping."
                  text="Cook something, make it yours, and mint your first Chef Card."
                  action={() => setView('My Kitchen')}
                  button="Let’s get cooking"
                />
              )}
            </section>
          ) : (
            <section>
              <PageHeading
                eyebrow="FOR ANOTHER HUNGRY EVENING"
                title="Your saved recipes"
                subtitle="Good ideas, tucked away until you need them."
              />
              {saved.length ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {saved.map((meal) => (
                    <div className="rounded-2xl border border-line bg-white p-5" key={meal.id}>
                      <div className="mb-4 flex h-32 justify-center rounded-xl bg-[#f4f5ed]">
                        {meal.uses.slice(0, 3).map((i) => (
                          <Food key={i.id} icon={i.icon} name={i.name} className="h-32 w-24" />
                        ))}
                      </div>
                      <h3 className="font-display font-bold">{meal.title}</h3>
                      <div className="my-3 flex gap-4 text-[10px] text-muted">
                        <span>{meal.minutes} mins</span>
                        <span>{meal.servings ?? 2} servings</span>
                        <span>{meal.equipment}</span>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setRecipeIndex(0)
                            setMeals([meal])
                          }}
                          className={`${primaryButton} flex-1`}
                        >
                          View recipe
                          <ArrowRight size={14} />
                        </button>
                        <button
                          onClick={() => bookmarkAMeal(meal)}
                          aria-label={`Unsave ${meal.title}`}
                          className="rounded-xl border border-line px-3 text-sage"
                        >
                          <Bookmark size={16} fill="currentColor" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Empty
                  icon={<Bookmark size={30} />}
                  title="A little collection of future dinners."
                  text="Bookmark a meal suggestion and it’ll be waiting right here."
                  action={() => setView('My Kitchen')}
                  button="Find something good"
                />
              )}
            </section>
          )}
          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-[8px] text-[#a4aa95]">
            <span className="flex items-center gap-1.5">
              <Sprout size={12} />A little kinder to your wallet. A lot kinder to the planet.
            </span>
            <span>
              Made for real Malaysian kitchens.
            </span>
          </footer>
        </main>
      </div>
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 25, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 10, opacity: 0 }}
            role="status"
            className="fixed bottom-5 left-1/2 z-[80] flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-3 rounded-xl bg-forest px-5 py-3.5 text-xs leading-5 text-white shadow-xl"
          >
            <Leaf size={16} className="shrink-0 text-[#d7dfbd]" />
            {toast}
            <button
              onClick={() => setToast('')}
              aria-label="Dismiss message"
              className="ml-2 shrink-0"
            >
              <X size={13} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
      {modal === 'receipt' && (
        <Dialog onClose={() => setModal(null)} title="Receipt scanner">
          <div className="p-7 sm:p-9">
            <div className="mb-5 grid size-12 place-items-center rounded-2xl bg-sage-light text-sage">
              <ScanLine size={25} />
            </div>
            <p className="mb-2 text-[9px] font-bold uppercase tracking-[1.8px] text-sage">
              LESS TYPING. MORE LIVING.
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              {receiptStage === 'done'
                ? 'A fridge full of possibility.'
                : receiptStage === 'review'
                  ? 'A few fresh possibilities.'
                  : 'Groceries in. Good things out.'}
            </h2>
            <p className="mb-6 mt-3 text-xs leading-6 text-muted">
              {receiptStage === 'done'
                ? 'Your matched groceries are stocked. Now let’s give them a delicious next chapter.'
                : receiptStage === 'review'
                  ? 'Review the matched groceries before adding them. Estimated quantities and use-by days are labelled.'
                  : 'Upload a receipt photo to extract its text. Review the lines, then ask the grocery matcher to build your pantry list.'}
            </p>
            {receiptStage === 'start' ? (
              <>
                <input
                  type="file"
                  accept="image/*"
                  ref={fileRef}
                  className="hidden"
                  onChange={onFileChange}
                />
                {receiptPreview ? (
                  <div className="mb-4 flex items-center gap-3 rounded-xl border border-line bg-white px-4 py-3">
                    <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-sage-light text-sage">
                      <FileImage size={18} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium">{receiptFileName}</p>
                      <p className="text-[10px] text-muted">
                        {isScanning ? 'Extracting text…' : 'Ready to match'}
                      </p>
                    </div>
                    <button
                      disabled={isScanning || isMatchingReceipt}
                      onClick={() => fileRef.current?.click()}
                      className="shrink-0 text-[10px] text-sage disabled:opacity-40"
                    >
                      Change
                    </button>
                  </div>
                ) : (
                  <button
                    disabled={isScanning || isMatchingReceipt}
                    onClick={() => fileRef.current?.click()}
                    className="mb-4 flex w-full flex-col items-center gap-3 rounded-xl border border-dashed border-[#cbd5bc] bg-[#f4f6ed] p-8 text-sage"
                  >
                    {isScanning ? (
                      <span className="text-xs font-medium">Scanning receipt...</span>
                    ) : (
                      <>
                        <Upload size={25} />
                        <span className="text-xs font-medium">Preview a receipt photo</span>
                        <span className="text-[9px] text-muted">
                          JPG, PNG, or WebP · up to 10MB
                        </span>
                      </>
                    )}
                  </button>
                )}
                {/* <div className="mb-3 flex flex-wrap gap-2">
                  {(Object.keys(receiptSamples) as Array<keyof typeof receiptSamples>).map(
                    (store) => (
                      <button
                        key={store}
                        onClick={() => setReceiptText(receiptSamples[store])}
                        className={`rounded-full border px-3 py-1.5 text-[9px] ${receiptText === receiptSamples[store]
                          ? 'border-forest bg-forest text-white'
                          : 'border-line bg-white text-muted'
                          }`}
                      >
                        {store}
                      </button>
                    ),
                  )}
                </div> */}
                <label className="mb-4 block text-[10px] font-semibold">
                  Receipt lines
                  <textarea
                    value={receiptText}
                    onChange={(event) => setReceiptText(event.target.value.slice(0, 12000))}
                    rows={7}
                    className={`${fieldClass} mt-2 resize-y font-mono !text-[10px] !leading-5`}
                    placeholder="Paste grocery lines here..."
                  />
                </label>
                <button disabled={isScanning || isMatchingReceipt || !receiptText.trim()} onClick={reviewReceiptItems} className={`${primaryButton} w-full`}>
                  {isScanning || isMatchingReceipt ? (
                    <>
                      <Loader2 size={16} className="animate-spin" />
                      {isScanning ? 'Extracting receipt text...' : 'Matching groceries...'}
                    </>
                  ) : (
                    <>
                      <ScanLine size={16} />
                      Match groceries with local rules
                      <ArrowRight size={15} />
                    </>
                  )}
                </button>
                <p className="mt-3 text-center text-[8px] leading-4 text-muted">
                  First, OCR extracts the printed text. This button then sends that text to the chat agent to identify groceries and prepare your pantry list.
                </p>
              </>
            ) : receiptStage === 'review' ? (
              <>
                <div className="mb-5 space-y-2">
                  {receiptItems.map((item, index) => {
                    const chosen = receiptChosen.includes(item.id)
                    return (
                      <button
                        key={`${index}`}
                        onClick={() =>
                          setReceiptChosen((prev) =>
                            prev.includes(item.id)
                              ? prev.filter((i) => i !== item.id)
                              : [...prev, item.id],
                          )
                        }
                        className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${chosen ? 'border-forest/30 bg-forest/5' : 'border-line bg-white'}`}
                      >
                        <div className={`mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${chosen ? 'bg-forest/10 text-forest' : 'bg-[#f4f6ed] text-muted'}`}>
                          {item.name.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-semibold leading-tight">{item.name}</p>
                            {item.localName && item.localName !== item.name && (
                              <span className="text-[9px] font-medium text-sage">{item.localName}</span>
                            )}
                          </div>
                          <p className="mt-1 text-[10px] text-muted">
                            {item.quantityDescription ?? (item.grams > 0 ? `${item.grams}g` : 'Qty not stated')} · {item.days}d shelf life
                          </p>
                          <p className="mt-0.5 truncate text-[9px] text-muted/60">{item.originalDescription}</p>
                        </div>
                        <span
                          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border transition-colors ${chosen ? 'border-forest bg-forest text-white' : 'border-line'}`}
                        >
                          {chosen && <Check size={11} />}
                        </span>
                      </button>
                    )
                  })}
                </div>
                <button
                  onClick={handleStockReceiptItems}
                  disabled={!receiptChosen.length || isStocking}
                  className={`${primaryButton} w-full`}
                >
                  {isStocking
                    ? "Stocking..."
                    : `Stock my fridge · ${receiptChosen.length} items`}
                  {!isStocking && <Plus size={16} />}
                </button>
                <p className="mt-3 text-center text-[9px] text-muted">
                  Existing items are topped up, not replaced.
                </p>
              </>
            ) : (
              <>
                <div className="mb-6 flex flex-col items-center gap-2 rounded-xl bg-sage-light py-7 text-center">
                  <div className="grid size-10 place-items-center rounded-full bg-forest text-white">
                    <Check size={20} />
                  </div>
                  <p className="text-sm font-semibold text-forest">Fridge stocked!</p>
                  <p className="text-[11px] text-muted">{receiptChosen.length} {receiptChosen.length === 1 ? 'item' : 'items'} added to your fridge.</p>
                </div>
                <button className={`${primaryButton} w-full`} onClick={() => setModal(null)}>
                  Done
                  <ArrowRight size={16} />
                </button>
              </>
            )}
          </div>
        </Dialog>
      )}
      {modal === 'add' && (
        <Dialog onClose={() => setModal(null)} title="Add a pantry item">
          <form onSubmit={addPantryItem} className="p-8">
            <Plus className="mb-5 text-sage" size={28} />
            <h2 className="font-display text-2xl font-bold tracking-tight">Something fresh?</h2>
            <p className="mb-6 mt-2 text-xs text-muted">
              Add a little more possibility to your fridge. We’ll use a matching picture when one is available.
            </p>
            <label className="mb-4 block text-xs font-medium">
              Ingredient name
              <input
                autoFocus
                required
                maxLength={40}
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
                className={`${fieldClass} mt-2`}
                placeholder="e.g. Broccoli"
              />
            </label>
            <div className="mb-4 grid grid-cols-2 gap-4">
              <label className="text-xs font-medium">
                Quantity (grams)
                <input
                  required
                  type="number"
                  min={1}
                  max={10000}
                  value={addGrams}
                  onChange={(e) => setAddGrams(Number(e.target.value))}
                  className={`${fieldClass} mt-2`}
                />
              </label>
              <label className="text-xs font-medium">
                Use within (days)
                <input
                  required
                  type="number"
                  min={0}
                  max={365}
                  value={addDays}
                  onChange={(e) => setAddDays(Number(e.target.value))}
                  className={`${fieldClass} mt-2`}
                />
              </label>
            </div>
            <label className="mb-6 block text-xs font-medium">
              Category
              <select
                value={addCategoryId}
                onChange={(e) => setAddCategoryId(e.target.value)}
                className={`${fieldClass} mt-2`}
              >
                {initialData.categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <button disabled={isAddingPantry} type="submit" className={`${primaryButton} w-full`}>
              {isAddingPantry ? 'Adding…' : 'Add to my fridge'}
              {!isAddingPantry && <Plus size={15} />}
            </button>
          </form>
        </Dialog>
      )}
      {editingPantryItem && (
        <Dialog onClose={() => setEditingPantryItem(null)} title={`Edit ${editingPantryItem.name}`}>
          <form onSubmit={savePantryItemEdit} className="p-8">
            <Pencil className="mb-4 text-sage" size={24} />
            <h2 className="font-display text-2xl font-bold tracking-tight">Adjust your ingredient</h2>
            <p className="mb-6 mt-2 text-xs text-muted">Update the amount you have or move it to another category.</p>
            <div className="mb-4 grid grid-cols-2 gap-4">
              <label className="text-xs font-medium">
                Quantity (grams)
                <input
                  required
                  type="number"
                  min={0}
                  max={10000}
                  value={editGrams}
                  onChange={(event) => setEditGrams(Number(event.target.value))}
                  className={`${fieldClass} mt-2`}
                />
              </label>
              <label className="text-xs font-medium">
                Use within (days)
                <input
                  required
                  type="number"
                  min={0}
                  max={365}
                  value={editDays}
                  onChange={(event) => setEditDays(Number(event.target.value))}
                  className={`${fieldClass} mt-2`}
                />
              </label>
            </div>
            <label className="mb-6 block text-xs font-medium">
              Category
              <select
                required
                value={editCategoryId}
                onChange={(event) => setEditCategoryId(event.target.value)}
                className={`${fieldClass} mt-2`}
              >
                {initialData.categories.map((item) => (
                  <option key={item.id} value={item.id}>{item.name}</option>
                ))}
              </select>
            </label>
            <button disabled={isSavingPantryEdit} type="submit" className={`${primaryButton} w-full`}>
              {isSavingPantryEdit ? 'Saving…' : 'Save changes'}
              {!isSavingPantryEdit && <Check size={15} />}
            </button>
          </form>
        </Dialog>
      )}
      {deleteTarget && (
        <Dialog onClose={() => isDeletingPantryItem ? undefined : setDeleteTarget(null)} title={`Remove ${deleteTarget.name}?`}>
          <div className="p-8">
            <Trash2 className="mb-4 text-[#a16d59]" size={24} />
            <h2 className="font-display text-2xl font-bold tracking-tight">Take it out of your fridge?</h2>
            <p className="mb-6 mt-2 text-xs leading-6 text-muted">
              This removes {deleteTarget.name} from your pantry. You can add it again later.
            </p>
            <div className="flex gap-3">
              <button
                disabled={isDeletingPantryItem}
                onClick={confirmDeletePantryItem}
                className="flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-[#a16d59] px-4 text-xs font-semibold text-white transition hover:bg-[#8e5c49] disabled:opacity-50"
              >
                {isDeletingPantryItem ? 'Removing…' : 'Remove ingredient'}
                {!isDeletingPantryItem && <Trash2 size={14} />}
              </button>
              <button
                disabled={isDeletingPantryItem}
                onClick={() => setDeleteTarget(null)}
                className="min-h-11 rounded-xl border border-line px-4 text-xs font-semibold text-muted"
              >
                Keep it
              </button>
            </div>
          </div>
        </Dialog>
      )}
      {modal === 'help' && (
        <Dialog onClose={() => setModal(null)} title="How DapurMate works">
          <div className="p-8">
            <span className="mb-5 grid size-14 place-items-center rounded-2xl bg-sage-light text-sage">
              <CookingPot size={30} />
            </span>
            <p className="mb-2 text-[9px] font-bold uppercase tracking-widest text-sage">
              YOUR PANTRY. YOUR MEALS.
            </p>
            <h2 className="font-display text-2xl font-bold tracking-tight">
              Less “what’s for dinner?”
              <br />
              More good things.
            </h2>
            {[
              {
                title: 'Start with your fridge',
                text: 'Add ingredients yourself or scan a receipt. Use-soon badges help you decide what needs a little love.',
              },
              {
                title: 'A little drag. A little sizzle.',
                text: 'Tap or drag ingredients into your wok. Set your servings, time, equipment, and how pedas you like it.',
              },
              {
                title: 'Cook it. Make it yours. Keep the story.',
                text: 'Browse recipe ideas and exact missing quantities, pick a favorite, then follow the cooking cards and mint a shareable Chef Card.',
              },
            ].map((s, i) => (
              <div key={s.title} className="mt-6 flex gap-3">
                <span className="grid size-7 shrink-0 place-items-center rounded-full bg-sage-light text-[10px] text-sage">
                  {i + 1}
                </span>
                <div>
                  <h3 className="text-xs font-semibold">{s.title}</h3>
                  <p className="mt-1 text-[11px] leading-6 text-muted">{s.text}</p>
                </div>
              </div>
            ))}
            <details className="mb-6 rounded-xl border border-line bg-white p-4 text-[10px] leading-5 text-muted">
              <summary className="cursor-pointer font-semibold text-forest">
                How meal ideas work
              </summary>
              <ul className="mt-3 list-disc space-y-1 pl-4">
                <li>Items with 0–2 days left sort first and count as rescued when used.</li>
                <li>Receipt lines are matched into groceries, with estimates labelled when quantity is missing.</li>
                <li>
                  Choose 1–8 servings; ingredient and seasoning quantities scale with the count.
                </li>
                <li>Protein with a time limit under 25 minutes shows a reminder to review the cooking steps.</li>
                <li>Equipment changes temperatures, cooking language, and timer lengths.</li>
                <li>Finishing a meal deducts only the exact tracked ingredient quantities.</li>
              </ul>
            </details>
            <button onClick={() => setModal(null)} className={`${primaryButton} w-full`}>
              Let’s see what’s cooking
              <ArrowRight size={15} />
            </button>
          </div>
        </Dialog>
      )}
      {modal === 'notifications' && (
        <Dialog onClose={() => setModal(null)} title="Your fridge reminders">
          <div className="p-8">
            <Bell size={25} className="mb-5 text-sage" />
            <h2 className="font-display text-2xl font-bold">A little nudge from your fridge.</h2>
            <p className="mb-5 mt-3 text-xs leading-6 text-muted">
              These are the first ingredients to use in your pantry.
            </p>
            {urgent.length ? (
              urgent.map((i) => (
                <div key={i.id} className="flex items-center gap-3 border-t border-line py-3">
                  <Food icon={i.icon} name={i.name} className="size-14" />
                  <div>
                    <p className="text-xs font-semibold">{i.name}</p>
                    <span className="text-[10px] text-muted">
                      {i.grams}g · {i.days} day{i.days === 1 ? '' : 's'} left
                    </span>
                  </div>
                  <button
                    className="ml-auto text-xs font-medium text-sage"
                    onClick={() => {
                      selectItem(i.id, true)
                      setView('My Kitchen')
                      setModal(null)
                    }}
                  >
                    Into the wok
                    <ArrowRight size={12} className="ml-1 inline" />
                  </button>
                </div>
              ))
            ) : (
              <p className="text-sm text-sage">No urgent ingredients. A little breathing room.</p>
            )}
          </div>
        </Dialog>
      )}
      {modal === 'profile' && (
        <Dialog
          onClose={() => {
            setModal(null)
            setResetConfirm(false)
          }}
          title={`${displayName}’s DapurMate profile`}
        >
          <div className="p-8">
            <span className="mb-5 grid size-16 place-items-center rounded-full bg-[#eddec5] font-display text-2xl text-[#9b805b]">
              {displayInitial}
            </span>
            <h2 className="font-display text-2xl font-bold">{displayName}’s little kitchen</h2>
            <p className="mb-6 mt-3 text-xs leading-6 text-muted">
              Your name is saved with your account and will be here when you sign in again. Your
              kitchen details are loaded from your account data, while saved recipes stay in this
              browser.
            </p>
            <button
              onClick={() => {
                setView('Chef Passport')
                setModal(null)
              }}
              className={`${primaryButton} mb-4 w-full`}
            >
              Open your Chef Passport
              <Trophy size={15} />
            </button>
            <button
              disabled={isSigningOut}
              onClick={async () => {
                if (isSigningOut) return

                try {
                  await signOut()
                  window.location.replace('/')
                } finally {
                  setIsSigningOut(false)
                }
              }}
              className="flex w-full items-center justify-center gap-2 py-3 text-[11px] text-muted"
            >
              {isSigningOut ? (
                <>
                  <Loader2 size={13} className="animate-spin" />
                  Signing out...
                </>
              ) : (
                <>
                  <RotateCcw size={13} />
                  Sign out
                </>
              )}
            </button>
            {resetConfirm ? (
              <div className="rounded-xl border border-[#e6d4bd] bg-[#f8eee1] p-4">
                <p className="mb-4 text-xs leading-6 text-[#9d815b]">
                  Reset your pantry? This also removes your local Chef Cards and
                  saved recipes. Download any cards you want to keep first.
                </p>
                <div className="flex gap-3">
                  <button
                    disabled={isResetting}
                    onClick={resetDemo}
                    className="rounded-lg bg-[#ad7855] px-4 py-2 text-xs text-white"
                  >
                    {isResetting ? "Resetting..." : "Reset pantry"}
                  </button>
                  <button onClick={() => setResetConfirm(false)} className="text-xs text-muted">
                    Keep my kitchen
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setResetConfirm(true)}
                className="flex w-full items-center justify-center gap-2 py-3 text-[11px] text-muted"
              >
                <RotateCcw size={13} />
                Reset kitchen
              </button>
            )}
          </div>
        </Dialog>
      )}
      {meals && recipeIndex === null && (
        <RecipeBrowser
          meals={meals}
          pantry={pantry}
          saved={saved}
          onSave={bookmarkAMeal}
          onSelect={(meal) => setRecipeIndex(meals.indexOf(meal))}
          onClose={() => setMeals(null)}
        />
      )}
      {meals && recipeIndex !== null && (
        <MealDeck
          meals={meals}
          initialIndex={recipeIndex}
          onBack={meals.length > 1 ? () => setRecipeIndex(null) : undefined}
          pantry={pantry}
          saved={saved}
          onSave={bookmarkAMeal}
          onClose={() => setMeals(null)}
          onCook={(meal) => {
            setCooking(meal)
            setMeals(null)
          }}
        />
      )}
      {cooking && (
        <CookingMode
          meal={cooking}
          sound={sound}
          onClose={() => setCooking(null)}
          onComplete={async () => await onCompleteCooking(cooking)}
        />
      )}
      {finished && (
        <MintCard
          displayName={displayName}
          meal={finished}
          onClose={() => setFinished(null)}
          onMint={async (note, shared) => {
            const newCard = await createChefCard(
              {
                meal: finished,
                note,
                shared,
                chef: displayName,
                date: new Date().toISOString(),
              }
            )
            setCards((prev) => [
              ...prev,
              newCard,
            ])

            setFinished(null)
            setView('Chef Passport')
            setToast('Your little kitchen victory, kept forever in this browser.')
            return newCard
          }}
        />
      )}
    </div>
  )
}

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="relative grid size-9 place-items-center rounded-[11px] bg-forest text-[#f9f7eb]">
        <CookingPot size={22} strokeWidth={1.6} />
        <span className="absolute -right-1 -top-1 grid size-4 place-items-center rounded-full bg-[#dda66d]">
          <Leaf size={10} className="text-white" />
        </span>
      </span>
      <span className="font-display text-[20px] font-extrabold tracking-[-1px]">
        dapur<span className="text-[#7f9168]">mate</span>
        <span className="text-orange">.</span>
      </span>
    </div>
  )
}
function PageHeading({
  eyebrow,
  title,
  subtitle,
}: {
  eyebrow: string
  title: string
  subtitle: string
}) {
  return (
    <div className="mb-8 rounded-2xl border border-[#e9e4d6] bg-[#f3eddf] p-7 sm:p-9">
      <p className="mb-3 text-[8px] font-bold tracking-[1.8px] text-[#9b967e]">{eyebrow}</p>
      <h1 className="font-display text-3xl font-bold tracking-[-1px]">{title}</h1>
      <p className="mt-3 text-xs leading-6 text-muted">{subtitle}</p>
    </div>
  )
}
function Preference({
  label,
  icon,
  options,
  value,
  onChange,
}: {
  label: string
  icon: ReactNode
  options: string[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div className="mt-3 flex items-center gap-2">
      <span className="flex w-[66px] shrink-0 items-center gap-1.5 text-[8px] text-[#939b86]">
        {icon}
        {label}
      </span>
      <div className="grid flex-1 grid-cols-3 gap-1">
        {options.map((option) => (
          <button
            key={option}
            onClick={() => onChange(option)}
            aria-pressed={value === option}
            className={`whitespace-nowrap rounded-md border px-1 py-[7px] text-[7px] ${value === option ? 'border-[#bdcbaa] bg-[#eff3e7] font-medium text-[#758a59]' : 'border-[#e9ece1] bg-white text-[#a0a591] hover:bg-[#f6f7f0]'}`}
          >
            {value === option && <Check size={8} className="mr-0.5 inline" />}
            {option}
          </button>
        ))}
      </div>
    </div>
  )
}
function Empty({
  icon,
  title,
  text,
  action,
  button,
}: {
  icon: ReactNode
  title: string
  text: string
  action: () => void
  button: string
}) {
  return (
    <div className="rounded-2xl border border-dashed border-[#d8dfcc] bg-[#f2f5eb] px-6 py-14 text-center">
      <span className="mb-5 inline-flex text-sage">{icon}</span>
      <h3 className="font-display text-xl font-bold tracking-tight">{title}</h3>
      <p className="mx-auto mb-6 mt-3 max-w-sm text-xs leading-6 text-muted">{text}</p>
      <button onClick={action} className={primaryButton}>
        {button}
        <ArrowRight size={14} />
      </button>
    </div>
  )
}
function CommunityPreview({ card, onOpen }: { card: ChefCard; onOpen: () => void }) {
  return (
    <button
      onClick={onOpen}
      className="group flex items-center gap-4 rounded-xl border border-line bg-white p-3 text-left transition hover:border-[#c5d1b8] hover:shadow-sm"
    >
      <div className="relative flex size-[76px] shrink-0 items-center justify-center overflow-hidden rounded-lg bg-[#f2f2e9]">
        {card.meal.uses[0]?.icon === 'cabbage' ? (
          <Image
            src="/images/cabbage-bowl.png"
            alt="Garlic cabbage in a ceramic bowl"
            width={100}
            height={100}
            className="h-full w-full object-cover"
          />
        ) : (
          <Food
            icon={card.meal.uses[0]?.icon ?? 'tofu'}
            name={card.meal.title}
            className="size-20"
          />
        )}
      </div>
      <div className="min-w-0">
        <span className="text-[7px] text-[#a2a48d]">
          {card.chef} <span className="mx-1">·</span>
          {card.date === 'Sample Chef Card' ? 'Community kitchen' : 'Your kitchen remix'}
        </span>
        <h3 className="mt-1 font-display text-[12px] font-bold tracking-[-.2px]">
          {card.meal.title}
        </h3>
        <p className="mt-1 truncate text-[9px] text-muted">
          “{card.note || 'Made with a little pantry magic.'}”
        </p>
        <span className="mt-2 inline-flex items-center gap-1 text-[7px] text-[#8d9b75]">
          <Leaf size={9} />
          {card.meal.rescued}g rescued<span className="mx-1">·</span>RM{' '}
          {card.meal.savings.toFixed(2)} est. saved
        </span>
      </div>
      <ArrowRight
        size={15}
        className="ml-auto shrink-0 text-[#98a47f] transition group-hover:translate-x-1"
      />
    </button>
  )
}

function MealDeck({
  meals,
  initialIndex,
  onBack,
  pantry,
  saved,
  onSave,
  onClose,
  onCook,
}: {
  meals: Meal[]
  initialIndex: number
  onBack?: () => void
  pantry: PantryItem[]
  saved: Meal[]
  onSave: (meal: Meal) => void
  onClose: () => void
  onCook: (meal: Meal) => void
}) {
  const [index, setIndex] = useState(initialIndex)
  const [flipped, setFlipped] = useState(false)
  const meal = meals[index]
  const availability = meal ? getMealAvailability(meal, pantry) : null
  const missing = availability?.missing ?? []
  const [acknowledged, setAcknowledged] = useState(false)
  const skip = () => {
    setFlipped(false)
    setAcknowledged(false)
    setIndex((i) => i + 1)
  }
  return (
    <Dialog wide title="Your meal ideas" onClose={onClose}>
      <div className="p-6 sm:p-8">
        {onBack && (
          <button
            onClick={onBack}
            className="mb-5 flex items-center gap-1.5 pr-8 text-[11px] font-semibold text-sage"
          >
            <ArrowLeft size={13} />
            Back to all {meals.length} recipes
          </button>
        )}
        <div className="mb-2 flex items-center gap-1.5 text-[8px] font-bold uppercase tracking-[1.5px] text-sage">
          <Sparkles size={12} />A LITTLE INSPIRATION, MADE FOR YOUR WOK
        </div>
        <h2 className="mb-2 font-display text-2xl font-bold tracking-tight">
          Tonight could taste like this.
        </h2>
        <p className="mb-6 text-[10px] text-muted">
          Review ingredients and quantities before cooking.
        </p>
        {meal ? (
          <>
            <div className="perspective-midrange">
              <motion.div
                key={meal.id}
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.5}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -90) skip()
                  else if (info.offset.x > 90 && (!missing.length || acknowledged)) onCook(meal)
                }}
                className="cursor-grab touch-pan-y active:cursor-grabbing"
              >
                <motion.div
                  animate={{ rotateY: flipped ? 180 : 0 }}
                  transition={{ duration: 0.45 }}
                  className="relative min-h-[395px] transform-3d"
                >
                  <div className={`backface-hidden ${flipped ? 'pointer-events-none' : ''}`}>
                    <div className="relative mb-5 flex h-44 items-center justify-center overflow-hidden rounded-2xl bg-[#edf0e3] sm:h-48">
                      <div className="absolute size-60 rounded-full border border-[#dce3cb]" />
                      <WokArt active>
                        {meal.uses.slice(0, 3).map((i, idx) => (
                          <span
                            key={i.id}
                            className={`absolute ${['-left-2 -top-5 -rotate-12', 'left-14 -top-2 rotate-12', 'left-6 -top-9'][idx]}`}
                          >
                            <Food icon={i.icon} name={i.name} className="size-24" />
                          </span>
                        ))}
                      </WokArt>
                      <span className="absolute bottom-3 right-3 rounded-full bg-white/90 px-3 py-1.5 text-[8px] text-sage">
                        {index + 1} of {meals.length}
                      </span>
                    </div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="font-display text-[25px] font-bold leading-snug tracking-[-.8px]">
                          {meal.title}
                        </h3>
                        <p className="mt-1 font-editorial text-sm italic text-sage">
                          {meal.malayTitle}
                        </p>
                      </div>
                      <button
                        onClick={() => onSave(meal)}
                        aria-label="Bookmark this recipe"
                        className="grid size-10 shrink-0 place-items-center rounded-full border border-line text-sage"
                      >
                        <Bookmark
                          size={18}
                          fill={saved.some((i) => i.id === meal.id) ? 'currentColor' : 'none'}
                        />
                      </button>
                    </div>
                    <p className="my-4 text-xs leading-6 text-muted">{meal.description}</p>
                    <div className="flex flex-wrap gap-3 text-[10px] text-sage">
                      <span className="flex items-center gap-1">
                        <Users size={12} />
                        {meal.servings ?? 2} {(meal.servings ?? 2) === 1 ? 'serving' : 'servings'}
                      </span>
                      <span className="flex items-center gap-1">
                        <Clock3 size={12} />
                        {meal.minutes} mins
                      </span>
                      <span className="flex items-center gap-1">
                        <CookingPot size={12} />
                        {meal.equipment}
                      </span>
                      <span className="flex items-center gap-1">
                        <Flame size={12} />
                        {meal.spice}
                      </span>
                      <span className="flex items-center gap-1">
                        <Leaf size={12} />
                        {meal.rescued}g use-soon food
                      </span>
                    </div>
                  </div>
                  <div
                    className={`absolute inset-0 rotate-y-180 rounded-2xl border border-[#dce3ce] bg-[#f0f4e7] p-6 backface-hidden ${!flipped ? 'pointer-events-none' : ''}`}
                  >
                    <span className="mb-3 flex items-center gap-2 text-xs font-semibold text-sage">
                      <Lightbulb size={17} />A little Malaysian pantry wisdom
                    </span>
                    <p className="font-editorial text-xl leading-relaxed italic text-[#708159]">
                      {meal.swap}
                    </p>
                    <div className="my-5 border-t border-[#d8e1c9]" />
                    <h4 className="mb-3 text-xs font-semibold">Your cooking roadmap</h4>
                    <ol className="space-y-3">
                      {meal.steps.map((s, i) => (
                        <li
                          key={s.title}
                          className="flex items-center gap-2 text-[11px] text-[#899474]"
                        >
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-[8px]">
                            {i + 1}
                          </span>
                          {s.title}
                          {s.seconds > 0 && <Timer size={11} className="ml-auto shrink-0" />}
                        </li>
                      ))}
                    </ol>
                    <p className="mt-5 text-[9px] leading-5 text-muted">
                      Uses {meal.uses.map((i) => `${i.grams}g ${i.name}`).join(', ')}.
                      {meal.staples.length > 0 && ` Staples: ${meal.staples.join(', ')}.`}
                    </p>
                  </div>
                </motion.div>
              </motion.div>
            </div>
            <button
              onClick={() => setFlipped(!flipped)}
              className="my-5 flex w-full items-center justify-center gap-1.5 text-[10px] text-sage"
            >
              <RotateCcw size={12} />
              {flipped ? 'Back to the good stuff' : 'Flip for swaps & a sneak peek'}
            </button>
            <div className="mb-5 overflow-hidden rounded-xl border border-line bg-white">
              <div className="flex items-center justify-between gap-3 border-b border-line bg-[#f4f6ee] px-4 py-3">
                <h3 className="text-xs font-semibold">What you’ll need</h3>
                <span className="text-[10px] text-muted">
                  For {meal.servings ?? 2} {(meal.servings ?? 2) === 1 ? 'serving' : 'servings'}
                </span>
              </div>
              <div className="grid grid-cols-[minmax(0,1fr)_55px_55px_60px] gap-2 border-b border-line px-4 py-2 text-[9px] font-medium text-muted">
                <span>Ingredient</span>
                <span className="text-right">Need</span>
                <span className="text-right">Have</span>
                <span className="text-right">Missing</span>
              </div>
              {availability?.ingredients.map((item) => (
                <div
                  key={item.key}
                  className="grid grid-cols-[minmax(0,1fr)_55px_55px_60px] items-center gap-2 border-b border-line px-4 py-3 text-[10px] last:border-b-0"
                >
                  <span className="font-medium">{item.name}</span>
                  <span className="text-right text-muted">{item.required}g</span>
                  <span className="text-right text-muted">{item.available}g</span>
                  <span
                    className={`text-right font-semibold ${item.missing ? 'text-[#ab8754]' : 'text-sage'}`}
                  >
                    {item.missing ? (
                      `+${item.missing}g`
                    ) : (
                      <Check size={13} className="ml-auto" aria-label="Enough in pantry" />
                    )}
                  </span>
                </div>
              ))}
              {meal.staples.length > 0 && (
                <p className="border-t border-line px-4 py-3 text-[9px] leading-5 text-muted">
                  Using your selected staples: {meal.staples.join(', ')}.
                </p>
              )}
            </div>
            {missing.length > 0 && (
              <label className="mb-4 flex items-start gap-2 rounded-lg bg-[#f6ebdb] p-3 text-[10px] leading-5 text-[#a38a63]">
                <input
                  type="checkbox"
                  checked={acknowledged}
                  onChange={(e) => setAcknowledged(e.target.checked)}
                  className="mt-1 accent-[#718461]"
                />
                <span>
                  I have the extra {missing.map((i) => `${i.missing}g ${i.name}`).join(', ')}{' '}
                  available outside my tracked fridge. Only the stock actually in my fridge will be
                  deducted.
                </span>
              </label>
            )}
            <div className="flex gap-3">
              <button
                onClick={skip}
                className="flex items-center justify-center gap-2 rounded-xl border border-line bg-white px-5 py-3 text-xs text-muted"
              >
                <X size={17} />
                Skip
              </button>
              <button
                onClick={() => onCook(meal)}
                disabled={missing.length > 0 && !acknowledged}
                className={`${primaryButton} flex-1`}
              >
                <CookingPot size={17} />
                Cook this!
                <ArrowRight size={15} />
              </button>
            </div>
          </>
        ) : (
          <Empty
            icon={<ChefHat size={32} />}
            title="A fresh idea is always around the corner."
            text="You’ve explored this little batch. Go back to the wok to change things up, or have another look."
            action={() => setIndex(0)}
            button="See these ideas again"
          />
        )}
      </div>
    </Dialog>
  )
}

function CookingMode({
  meal,
  sound,
  onClose,
  onComplete,
}: {
  meal: Meal
  sound: boolean
  onClose: () => void
  onComplete: () => void
}) {
  const [index, setIndex] = useState(0)
  const [remaining, setRemaining] = useState(meal.steps[0].seconds)
  const [running, setRunning] = useState(false)
  const [deadline, setDeadline] = useState(0)
  const step = meal.steps[index]
  const stepRef = useRef(index)
  const chimeRef = useRef(false)
  const [confirmExit, setConfirmExit] = useState(false)
  useEffect(() => {
    if (stepRef.current !== index) {
      setRemaining(meal.steps[index].seconds)
      setRunning(false)
      chimeRef.current = false
      stepRef.current = index
    }
  }, [index, meal.steps])
  useEffect(() => {
    if (!running) return
    const tick = () => {
      const value = Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
      setRemaining(value)
      if (!value) {
        setRunning(false)
        if (sound && !chimeRef.current) playKitchenSound('chime')
        chimeRef.current = true
      }
    }
    tick()
    const interval = setInterval(tick, 250)
    return () => clearInterval(interval)
  }, [running, deadline, sound])
  const progress = step.seconds ? remaining / step.seconds : 0
  return (
    <Dialog dark wide title={`Cooking ${meal.title}`} onClose={() => setConfirmExit(true)}>
      <div className="px-6 pb-7 pt-7 sm:px-10 sm:pb-10">
        <div className="mb-7 mr-12 flex gap-1.5">
          {meal.steps.map((s, i) => (
            <span
              key={s.title}
              className={`h-1 flex-1 rounded-full ${i <= index ? 'bg-[#dba56e]' : 'bg-white/15'}`}
            />
          ))}
        </div>
        <div className="mb-7 flex items-center gap-2 text-[9px] uppercase tracking-[2px] text-[#c8d0b9]">
          <CookingPot size={15} />
          DapurMate · Cooking companion
        </div>
        <p className="mb-2 text-[9px] font-semibold uppercase tracking-[1.8px] text-[#d1a372]">
          STEP {index + 1} OF {meal.steps.length}
        </p>
        <h2 className="max-w-xl font-display text-[28px] font-semibold leading-snug tracking-[-.7px] sm:text-[34px]">
          {step.title}
        </h2>
        <p className="my-6 text-[16px] leading-[1.95] text-[#d5dbca] sm:text-[19px]">
          {step.instruction}
        </p>
        {step.seconds > 0 && (
          <div className="my-7 flex flex-col items-center">
            <div className="relative grid size-36 place-items-center">
              <svg className="absolute size-full -rotate-90" viewBox="0 0 120 120">
                <circle cx="60" cy="60" r="53" fill="none" stroke="#ffffff15" strokeWidth="4" />
                <circle
                  cx="60"
                  cy="60"
                  r="53"
                  fill="none"
                  stroke="#d9a16a"
                  strokeWidth="4"
                  strokeLinecap="round"
                  strokeDasharray={333}
                  strokeDashoffset={333 * (1 - progress)}
                  className="transition-[stroke-dashoffset] duration-300"
                />
              </svg>
              <div className="text-center">
                <span className="font-display text-3xl tabular-nums">
                  {Math.floor(remaining / 60)
                    .toString()
                    .padStart(2, '0')}
                  :{(remaining % 60).toString().padStart(2, '0')}
                </span>
                <p className="mt-1 text-[8px] uppercase tracking-widest text-[#9ba992]">
                  {remaining === 0
                    ? 'Time to check your food'
                    : running
                      ? 'A little patience, chef'
                      : 'Your cooking timer'}
                </p>
              </div>
            </div>
            <div className="mt-4 flex items-center gap-5">
              <button
                onClick={() => {
                  if (running) {
                    setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)))
                    setRunning(false)
                  } else if (remaining > 0) {
                    setDeadline(Date.now() + remaining * 1000)
                    setRunning(true)
                  }
                }}
                disabled={!remaining}
                className="flex items-center gap-2 rounded-full bg-white/10 px-5 py-2.5 text-xs text-[#e0e5d5] disabled:opacity-40"
              >
                {running ? <Pause size={14} /> : <Play size={14} />}
                {running ? 'Pause' : 'Start timer'}
              </button>
              <button
                onClick={() => {
                  setRunning(false)
                  setRemaining(step.seconds)
                  chimeRef.current = false
                }}
                aria-label="Reset timer"
                className="text-[#b1bda5]"
              >
                <RotateCcw size={17} />
              </button>
            </div>
            <p role="status" className="mt-3 text-[10px] text-[#a6b299]">
              {remaining === 0
                ? 'Timer done. Check doneness before moving on.'
                : 'Timers are guides. Always check your food is cooked through.'}
            </p>
          </div>
        )}
        <div className="mt-7 flex items-center justify-between border-t border-white/10 pt-5">
          <button
            disabled={index === 0}
            onClick={() => {
              setRunning(false)
              setIndex(index - 1)
            }}
            className="flex items-center gap-2 text-xs text-[#bdc8ae] disabled:opacity-30"
          >
            <ArrowLeft size={14} />
            Previous
          </button>
          <button
            onClick={() => {
              setRunning(false)
              if (index === meal.steps.length - 1) onComplete()
              else setIndex(index + 1)
            }}
            className="flex items-center gap-2 rounded-xl bg-[#dca46d] px-5 py-3 text-xs font-semibold text-[#2b3e2d]"
          >
            {index === meal.steps.length - 1 ? 'All done, chef!' : 'Next step'}
            {index === meal.steps.length - 1 ? <Check size={15} /> : <ArrowRight size={15} />}
          </button>
        </div>
        <p className="mt-4 text-center text-[8px] text-[#899780]">
          {meal.title} · {meal.servings ?? 2} {(meal.servings ?? 2) === 1 ? 'serving' : 'servings'}{' '}
          · Finishing deducts the recipe quantities from your local pantry.
        </p>
        {confirmExit && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#172b23]/95 p-8">
            <div className="max-w-sm text-center">
              <CookingPot size={32} className="mx-auto mb-5 text-[#d1a372]" />
              <h3 className="font-display text-xl font-semibold">Taking a little break?</h3>
              <p className="my-4 text-xs leading-6 text-[#afbea1]">
                Leaving stops this timer and resets cooking progress. Your pantry stays unchanged.
              </p>
              <div className="flex justify-center gap-4">
                <button
                  className="rounded-xl border border-white/20 px-4 py-3 text-xs"
                  onClick={onClose}
                >
                  Leave cooking
                </button>
                <button
                  className="rounded-xl bg-[#d9a16a] px-4 py-3 text-xs text-ink"
                  onClick={() => setConfirmExit(false)}
                >
                  Keep cooking
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Dialog>
  )
}

async function downloadCard(card: ChefCard, notify: (text: string) => void) {
  try {
    // Canvas keeps the export entirely local and avoids cross-origin image/font dependencies.
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 1060
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Canvas unavailable')
    ctx.fillStyle = '#f5f0e3'
    ctx.fillRect(0, 0, 720, 1060)
    ctx.fillStyle = '#fffdf5'
    ctx.fillRect(45, 45, 630, 970)
    ctx.fillStyle = '#2f4d3c'
    ctx.textAlign = 'center'
    ctx.font = 'bold 39px monospace'
    ctx.fillText('DAPURMATE', 360, 120)
    ctx.font = '18px monospace'
    ctx.fillText('A LITTLE KITCHEN VICTORY', 360, 163)
    ctx.font = '16px monospace'
    ctx.fillText(card.chef + ' / ' + new Date(card.date).toLocaleDateString('en-MY'), 360, 205)
    ctx.setLineDash([6, 6])
    ctx.strokeStyle = '#b7b9a5'
    ctx.beginPath()
    ctx.moveTo(85, 240)
    ctx.lineTo(635, 240)
    ctx.stroke()
    const wrap = (text: string, y: number, font: string, lineHeight: number, maxWidth = 520) => {
      ctx.font = font
      let line = ''
      for (const word of text.split(' ')) {
        const test = line ? `${line} ${word}` : word
        if (ctx.measureText(test).width > maxWidth && line) {
          ctx.fillText(line, 360, y)
          y += lineHeight
          line = word
        } else line = test
      }
      if (line) {
        ctx.fillText(line, 360, y)
        y += lineHeight
      }
      return y
    }
    let y = wrap(card.meal.title.toUpperCase(), 305, 'bold 30px monospace', 40)
    y = wrap(card.note || 'Made with what I already had.', y + 22, '19px monospace', 30)
    y += 30
    ctx.font = 'bold 17px monospace'
    ctx.fillText('RESCUED FROM MY FRIDGE', 360, y)
    y += 37
    y = wrap(
      card.meal.uses.map((i) => `${i.name} (${i.grams}g)`).join(' / '),
      y,
      '17px monospace',
      27,
    )
    y += 30
    ctx.beginPath()
    ctx.moveTo(85, y)
    ctx.lineTo(635, y)
    ctx.stroke()
    y += 60
    ctx.font = 'bold 34px monospace'
    ctx.fillText(`${card.meal.rescued}g food rescued`, 360, y)
    y += 50
    ctx.fillText(`RM ${card.meal.savings.toFixed(2)} est. saved`, 360, y)
    ctx.font = '15px monospace'
    ctx.fillText('Illustrative savings vs. delivery', 360, y + 36)
    ctx.font = '17px monospace'
    ctx.fillText('SMALL SAVES. BIG HEART.', 360, 930)
    ctx.font = '13px monospace'
    ctx.fillText('DapurMate · Cook with what you have', 360, 968)
    const blob = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Export failed'))), 'image/png'),
    )
    const file = new File([blob], 'my-dapurmate-chef-card.png', { type: 'image/png' })
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: card.meal.title,
          text: 'A little kitchen victory with DapurMate.',
        })
        return
      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') return
      }
    }
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.download = file.name
    link.href = url
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 3000)
    notify('Chef Card downloaded. Ready for WhatsApp or your next Story.')
  } catch {
    notify('Couldn’t export this card. Please try again in your browser.')
  }
}

function MintCard({
  displayName,
  meal,
  onClose,
  onMint,
}: {
  displayName: string,
  meal: Meal
  onClose: () => void
  onMint: (note: string, shared: boolean) => Promise<ChefCard>,
}) {
  const [note, setNote] = useState('')
  const [shared, setShared] = useState(false)
  const [created, setCreated] = useState<ChefCard | null>(null)
  const [status, setStatus] = useState('')
  return (
    <Dialog title="Your Chef Card" onClose={onClose}>
      <div className="p-7 sm:p-9">
        <div className="mb-5 flex justify-center">
          <span className="grid size-14 place-items-center rounded-full bg-sage-light text-sage">
            <ChefHat size={28} />
          </span>
        </div>
        <h2 className="text-center font-display text-2xl font-bold tracking-tight">
          Look what you made.
        </h2>
        <p className="mb-6 mt-2 text-center text-xs leading-6 text-muted">
          A good meal. A little less waste. A story worth keeping.
        </p>
        <div className="receipt-paper relative mb-6 border-x border-[#e4dfd0] bg-[#fffef6] px-6 py-7 font-mono text-ink">
          <p className="text-center text-lg font-bold tracking-widest">DAPURMATE</p>
          <p className="mt-1 text-center text-[8px] tracking-widest text-muted">
            A LITTLE KITCHEN VICTORY
          </p>
          <div className="my-5 border-t border-dashed border-[#cdd0be]" />
          <h3 className="text-center text-base font-bold uppercase leading-7">{meal.title}</h3>
          <p className="mt-3 text-center text-[10px] leading-6 text-muted">
            “{note || 'Made with what I already had.'}”
          </p>
          <div className="my-4 flex flex-wrap justify-center gap-1">
            {meal.uses.map((i) => (
              <span className="rounded bg-[#edf0e2] px-2 py-1 text-[8px] text-sage" key={i.id}>
                {i.name} · {i.grams}g
              </span>
            ))}
          </div>
          <div className="my-5 border-t border-dashed border-[#cdd0be]" />
          <div className="flex justify-between text-[11px]">
            <span>FOOD RESCUED</span>
            <strong>{meal.rescued}g</strong>
          </div>
          <div className="mt-3 flex justify-between text-[11px]">
            <span>EST. SAVED VS DELIVERY</span>
            <strong>RM {meal.savings.toFixed(2)}</strong>
          </div>
          <p className="mt-3 text-center text-[7px] leading-4 text-muted">
            Illustrative estimates · your pantry has been updated
          </p>
          <div className="my-5 border-t border-dashed border-[#cdd0be]" />
          <p className="text-center text-[9px] tracking-widest text-sage">
            SMALL SAVES. BIG HEART.
          </p>
        </div>
        {!created && (
          <>
            <label className="block text-[10px] font-semibold">
              Your little remix
              <input
                maxLength={100}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className={`${fieldClass} mb-4 mt-2 !text-[11px]`}
                placeholder="Extra garlic & crispy edges. Just how I like it."
              />
            </label>
            <label className="mb-5 flex items-center gap-3">
              <input
                type="checkbox"
                checked={shared}
                onChange={(e) => setShared(e.target.checked)}
                className="size-4 accent-[#718461]"
              />
              <span className="text-[10px] text-muted">
                Add to the Community Fridge <span className="text-[8px]">(this browser only)</span>
              </span>
            </label>
          </>
        )}
        <button
          onClick={() => {
            const card: ChefCard = {
              id: `chef-${Date.now()}`,
              meal,
              note,
              shared,
              chef: `${displayName}`,
              date: new Date().toISOString(),
            }
            setCreated(card)
            void downloadCard(card, setStatus)
          }}
          className={`${primaryButton} w-full`}
        >
          <Download size={16} />
          Export Chef Card as PNG
        </button>
        <button
          onClick={async () => await onMint(note, shared)}
          className="mt-3 flex w-full items-center justify-center gap-2 py-2 text-[11px] text-sage"
        >
          Keep it in my Chef Passport
          <ArrowRight size={13} />
        </button>
        {status && (
          <p role="status" className="mt-3 text-center text-[10px] text-sage">
            {status}
          </p>
        )}
        <p className="mt-3 text-center text-[8px] text-muted">
          No pressure to share. This little victory is yours.
        </p>
      </div>
    </Dialog>
  )
}
