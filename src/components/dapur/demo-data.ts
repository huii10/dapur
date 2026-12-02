export type PantryItem = {
  id: string
  name: string
  localName: string
  grams: number
  days: number
  category: 'Vegetables' | 'Protein' | 'Pantry'
  icon: string
}
export type Preferences = {
  servings: number
  time: number
  spice: string
  equipment: string
}
export type Meal = {
  id: string
  title: string
  malayTitle: string
  description: string
  minutes: number
  servings: number
  equipment: string
  spice: string
  uses: { id: string; name: string; grams: number; icon: string }[]
  staples: string[]
  steps: { title: string; instruction: string; seconds: number }[]
  swap: string
  rescued: number
  savings: number
}
export type ChefCard = {
  id: string
  meal: Meal
  note: string
  shared: boolean
  date: string
  chef: string
}
export const initialPantry: PantryItem[] = [
  {
    id: 'kangkung',
    name: 'Kangkung',
    localName: 'Water spinach',
    grams: 200,
    days: 1,
    category: 'Vegetables',
    icon: 'kangkung',
  },
  {
    id: 'tofu',
    name: 'Tauhu',
    localName: 'Firm tofu',
    grams: 300,
    days: 2,
    category: 'Protein',
    icon: 'tofu',
  },
  {
    id: 'cabbage',
    name: 'Cabbage',
    localName: 'Kobis',
    grams: 350,
    days: 2,
    category: 'Vegetables',
    icon: 'cabbage',
  },
  {
    id: 'eggs',
    name: 'Eggs',
    localName: 'Telur ayam',
    grams: 360,
    days: 12,
    category: 'Protein',
    icon: 'eggs',
  },
  {
    id: 'chicken',
    name: 'Chicken',
    localName: 'Ayam',
    grams: 500,
    days: 3,
    category: 'Protein',
    icon: 'chicken',
  },
  {
    id: 'tomato',
    name: 'Tomatoes',
    localName: 'Tomato',
    grams: 250,
    days: 5,
    category: 'Vegetables',
    icon: 'tomato',
  },
  {
    id: 'carrot',
    name: 'Carrots',
    localName: 'Lobak merah',
    grams: 300,
    days: 8,
    category: 'Vegetables',
    icon: 'carrot',
  },
  {
    id: 'mushroom',
    name: 'Mushrooms',
    localName: 'Cendawan',
    grams: 200,
    days: 4,
    category: 'Vegetables',
    icon: 'mushroom',
  },
]
export const starterStaples = ['Garlic', 'Kicap manis', 'White vinegar', 'Cooking oil', 'Cili padi']
export const defaultPreferences: Preferences = {
  servings: 2,
  time: 15,
  spice: 'Medium',
  equipment: 'Wok / Stove',
}
export const sampleReceiptItems: PantryItem[] = [
  {
    id: 'receipt-kangkung',
    name: 'Kangkung',
    localName: 'KANGKUNG 200G',
    grams: 200,
    days: 2,
    category: 'Vegetables',
    icon: 'kangkung',
  },
  {
    id: 'receipt-tofu',
    name: 'Tauhu',
    localName: 'TAUHU KERAS',
    grams: 300,
    days: 3,
    category: 'Protein',
    icon: 'tofu',
  },
  {
    id: 'receipt-tomato',
    name: 'Tomatoes',
    localName: 'TOMATO LOCAL',
    grams: 250,
    days: 5,
    category: 'Vegetables',
    icon: 'tomato',
  },
]

export const receiptSamples = {
  'Jaya Grocer': `JAYA GROCER
KANGKUNG 200G 2.90
TAUHU KERAS 300G 3.20
TOMATO LOCAL 250G 3.50
PLASTIC BAG 0.20`,
  "Lotus's": `LOTUS'S MALAYSIA
KOBIS BULAT 1PC 4.80
TLR AYM 10S 7.90
LOBK MERAH 500G 3.60
SHAMPOO 12.90`,
  '99 Speedmart': `99 SPEEDMART
AYAM DADA 500G 9.50
CENDAWAN 200G 4.20
BERAS 1KG 8.90
BEG PLASTIK 0.20`,
} as const

type ReceiptRule = {
  terms: string[]
  item: Omit<PantryItem, 'id'>
}

const receiptRules: ReceiptRule[] = [
  {
    terms: ['KANGKUNG', 'WATER SPINACH'],
    item: {
      name: 'Kangkung',
      localName: 'Water spinach',
      grams: 200,
      days: 2,
      category: 'Vegetables',
      icon: 'kangkung',
    },
  },
  {
    terms: ['TAUHU', 'TOFU'],
    item: {
      name: 'Tauhu',
      localName: 'Firm tofu',
      grams: 300,
      days: 3,
      category: 'Protein',
      icon: 'tofu',
    },
  },
  {
    terms: ['KOBIS', 'CABBAGE'],
    item: {
      name: 'Cabbage',
      localName: 'Kobis',
      grams: 500,
      days: 5,
      category: 'Vegetables',
      icon: 'cabbage',
    },
  },
  {
    terms: ['TLR AYM', 'TELUR', 'EGG'],
    item: {
      name: 'Eggs',
      localName: 'Telur ayam',
      grams: 600,
      days: 14,
      category: 'Protein',
      icon: 'eggs',
    },
  },
  {
    terms: ['AYAM', 'CHICKEN'],
    item: {
      name: 'Chicken',
      localName: 'Ayam',
      grams: 500,
      days: 2,
      category: 'Protein',
      icon: 'chicken',
    },
  },
  {
    terms: ['TOMATO', 'TOMATOES'],
    item: {
      name: 'Tomatoes',
      localName: 'Tomato tempatan',
      grams: 250,
      days: 5,
      category: 'Vegetables',
      icon: 'tomato',
    },
  },
  {
    terms: ['LOBK MERAH', 'LOBAK MERAH', 'CARROT'],
    item: {
      name: 'Carrots',
      localName: 'Lobak merah',
      grams: 500,
      days: 10,
      category: 'Vegetables',
      icon: 'carrot',
    },
  },
  {
    terms: ['CENDAWAN', 'MUSHROOM'],
    item: {
      name: 'Mushrooms',
      localName: 'Cendawan',
      grams: 200,
      days: 4,
      category: 'Vegetables',
      icon: 'mushroom',
    },
  },
  {
    terms: ['BAYAM', 'SPINACH'],
    item: {
      name: 'Spinach',
      localName: 'Bayam',
      grams: 200,
      days: 2,
      category: 'Vegetables',
      icon: 'emoji:🥬',
    },
  },
  {
    terms: ['BROKOLI', 'BROCCOLI'],
    item: {
      name: 'Broccoli',
      localName: 'Brokoli',
      grams: 300,
      days: 5,
      category: 'Vegetables',
      icon: 'emoji:🥦',
    },
  },
  {
    terms: ['TIMUN', 'CUCUMBER'],
    item: {
      name: 'Cucumber',
      localName: 'Timun',
      grams: 300,
      days: 6,
      category: 'Vegetables',
      icon: 'emoji:🥒',
    },
  },
  {
    terms: ['BAWANG BESAR', 'ONION'],
    item: {
      name: 'Onions',
      localName: 'Bawang besar',
      grams: 500,
      days: 21,
      category: 'Vegetables',
      icon: 'emoji:🧅',
    },
  },
  {
    terms: ['BAWANG PUTIH', 'GARLIC'],
    item: {
      name: 'Garlic',
      localName: 'Bawang putih',
      grams: 150,
      days: 30,
      category: 'Pantry',
      icon: 'emoji:🧄',
    },
  },
  {
    terms: ['CILI', 'CHILLI', 'CHILI'],
    item: {
      name: 'Chillies',
      localName: 'Cili',
      grams: 100,
      days: 7,
      category: 'Vegetables',
      icon: 'emoji:🌶️',
    },
  },
  {
    terms: ['IKAN', 'FISH'],
    item: {
      name: 'Fish',
      localName: 'Ikan',
      grams: 500,
      days: 1,
      category: 'Protein',
      icon: 'emoji:🐟',
    },
  },
  {
    terms: ['UDANG', 'PRAWN', 'SHRIMP'],
    item: {
      name: 'Prawns',
      localName: 'Udang',
      grams: 400,
      days: 1,
      category: 'Protein',
      icon: 'emoji:🦐',
    },
  },
  {
    terms: ['DAGING', 'BEEF'],
    item: {
      name: 'Beef',
      localName: 'Daging lembu',
      grams: 500,
      days: 2,
      category: 'Protein',
      icon: 'meat_pack',
    },
  },
  {
    terms: ['BABI', 'PORK'],
    item: {
      name: 'Pork',
      localName: 'Daging babi',
      grams: 500,
      days: 2,
      category: 'Protein',
      icon: 'meat_pack',
    },
  },
  {
    terms: ['SUSU', 'MILK'],
    item: {
      name: 'Milk',
      localName: 'Susu',
      grams: 1000,
      days: 7,
      category: 'Protein',
      icon: 'dairy',
    },
  },
  {
    terms: ['KEJU', 'CHEESE'],
    item: {
      name: 'Cheese',
      localName: 'Keju',
      grams: 200,
      days: 14,
      category: 'Protein',
      icon: 'dairy',
    },
  },
  {
    terms: ['BERAS', 'RICE'],
    item: {
      name: 'Rice',
      localName: 'Beras',
      grams: 1000,
      days: 180,
      category: 'Pantry',
      icon: 'pantry_box',
    },
  },
  {
    terms: ['KICAP', 'SOY SAUCE'],
    item: {
      name: 'Kicap',
      localName: 'Soy sauce',
      grams: 340,
      days: 180,
      category: 'Pantry',
      icon: 'sauce_bottle',
    },
  },
  {
    terms: ['CUKA', 'VINEGAR'],
    item: {
      name: 'Vinegar',
      localName: 'Cuka',
      grams: 500,
      days: 365,
      category: 'Pantry',
      icon: 'sauce_bottle',
    },
  },
]

const ignoredReceiptTerms = [
  'PLASTIC',
  'BEG PLASTIK',
  'BAG',
  'SHAMPOO',
  'SOAP',
  'SABUN',
  'TISSUE',
  'DETERGENT',
  'TOTAL',
  'SUBTOTAL',
  'TAX',
]

export function parseReceiptText(text: string): PantryItem[] {
  const found: PantryItem[] = []
  text
    .toUpperCase()
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !ignoredReceiptTerms.some((term) => line.includes(term)))
    .forEach((line, lineIndex) => {
      const rule = receiptRules.find((entry) => entry.terms.some((term) => line.includes(term)))
      if (!rule) return
      const weightMatch = line.match(/(\d+(?:\.\d+)?)\s*(KG|G|ML|L)\b/)
      let grams = rule.item.grams
      if (weightMatch) {
        const amount = Number(weightMatch[1])
        const unit = weightMatch[2]
        grams = Math.round(amount * (unit === 'KG' || unit === 'L' ? 1000 : 1))
      }
      const existing = found.find(
        (item) => item.icon === rule.item.icon && item.name === rule.item.name,
      )
      if (existing) existing.grams += grams
      else
        found.push({
          ...rule.item,
          grams,
          id: `receipt-${lineIndex}-${rule.item.name.toLowerCase().replaceAll(' ', '-')}`,
        })
    })
  return found
}

export function iconForCustomItem(name: string, category: PantryItem['category']) {
  const normalized = name.trim().toUpperCase()
  const known = receiptRules.find((entry) => entry.terms.some((term) => normalized.includes(term)))
  if (known) return known.item.icon
  if (category === 'Vegetables') return 'veg_basket'
  if (category === 'Protein') return 'meat_pack'
  return 'pantry_box'
}

export function normalizeServings(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value)
    ? Math.min(8, Math.max(1, Math.round(value)))
    : 2
}

export function makeDemoMeals(
  items: PantryItem[],
  preferences: Preferences,
  staples: string[],
  batch: string,
): Meal[] {
  if (!items.length) return []
  const chicken = items.some((i) => i.icon === 'chicken')
  const seafood = items.some((i) => ['Fish', 'Prawns'].includes(i.name))
  const otherMeat = items.some((i) => ['Beef', 'Pork'].includes(i.name))
  if ((chicken || otherMeat) && preferences.time < 25)
    throw new Error('Choose 25 minutes for raw meat so there’s enough time to cook it safely.')
  if (preferences.equipment === 'Rice Cooker' && preferences.time < 15)
    throw new Error('Choose at least 15 minutes for a rice-cooker meal, including prep.')
  const servings = normalizeServings(preferences.servings)
  const portionScale = servings / 2
  const garlicCloves = Math.max(1, Math.round(2 * portionScale))
  const finishAmount = `${portionScale} tsp`
  const primary = [...items].sort((a, b) => a.days - b.days)[0]
  const uses = items.map((i) => ({
    id: i.id,
    name: i.name,
    grams: Math.round((i.icon === 'cabbage' ? 180 : i.icon === 'eggs' ? 120 : 150) * portionScale),
    icon: i.icon,
  }))
  const rescued = uses.reduce((sum, i) => {
    const stock = items.find((item) => item.id === i.id)!
    return sum + (stock.days <= 2 ? Math.min(stock.grams, i.grams) : 0)
  }, 0)
  const names = uses.map((i) => i.name.toLowerCase()).join(', ')
  const spice =
    preferences.spice === 'Pedas' && staples.includes('Cili padi')
      ? `Finely slice ${Math.max(1, Math.round(2 * portionScale))} cili padi; wash your hands afterward.`
      : preferences.spice === 'Medium' && staples.includes('Cili padi')
        ? `Slice ${0.5 * portionScale} cili padi for a gentle kick.`
        : 'Keep it mild; leave the chilli out.'
  const flavor = staples.includes('Kicap manis')
    ? `Finish with ${finishAmount} kicap manis, then taste before adding more.`
    : staples.includes('White vinegar')
      ? `Finish with ${finishAmount} white vinegar for brightness.`
      : 'Taste and serve as is, or add your preferred seasoning if available.'
  const prep = {
    title: 'A little prep, a lot of possibility',
    instruction: `For ${servings} serving${servings === 1 ? '' : 's'}, weigh out ${uses.map((i) => `${i.grams}g ${i.name.toLowerCase()}`).join(', ')}. Wash and cut vegetables into bite-sized pieces. ${chicken ? 'Use a separate board for chicken; cut it into 2cm pieces and wash hands and utensils.' : ''} ${items.some((i) => i.icon === 'tofu') ? 'Pat the tauhu dry and cube it.' : ''} ${items.some((i) => i.icon === 'eggs') ? 'Beat the eggs in a bowl.' : ''} ${spice}${servings > 2 ? ' Cook in batches if needed to avoid overcrowding; allow extra time for additional batches.' : ''}`,
    seconds: 0,
  }
  const aromatics = staples.includes('Garlic')
    ? `Add ${garlicCloves} sliced garlic clove${garlicCloves === 1 ? '' : 's'} and stir for 30 seconds.`
    : 'Let the pan heat for 30 seconds.'
  const oil = staples.includes('Cooking oil')
    ? `${portionScale} tbsp cooking oil`
    : 'a splash of water, topping it up to prevent sticking'
  const safety = chicken
    ? 'Check the thickest chicken pieces reach 74°C; continue cooking if necessary.'
    : items.some((i) => i.name === 'Pork')
      ? 'Check pork reaches 71°C, then rest it for 3 minutes.'
      : items.some((i) => i.name === 'Beef')
        ? 'Check the beef is cooked to your preferred safe doneness before serving.'
        : items.some((i) => i.name === 'Fish')
          ? 'Cook until the fish is opaque and reaches 63°C at its thickest point.'
          : items.some((i) => i.name === 'Prawns')
            ? 'Cook until the prawns are opaque and firm throughout.'
            : items.some((i) => i.icon === 'eggs')
              ? 'Cook until the egg is fully set.'
              : 'The vegetables should be tender with a little bite.'
  const rawProtein = items.find(
    (i) => ['chicken', 'meat_pack'].includes(i.icon) || ['Fish', 'Prawns'].includes(i.name),
  )
  return [0, 1, 2].map((variant) => {
    const air = preferences.equipment === 'Air Fryer'
    const rice = preferences.equipment === 'Rice Cooker'
    const garlicLabel = staples.includes('Garlic') ? 'Garlic' : 'Homestyle'
    const tangyLabel = staples.includes('White vinegar') ? 'Tangy' : 'Simply delicious'
    const wokLabel =
      staples.includes('Garlic') && staples.includes('Kicap manis')
        ? 'Garlic-kicap'
        : staples.includes('Garlic')
          ? 'Garlic'
          : staples.includes('Kicap manis')
            ? 'Sweet-kicap'
            : 'Homestyle'
    const title = air
      ? `${variant === 0 ? 'Golden' : variant === 1 ? garlicLabel : tangyLabel} air-fryer ${primary.name.toLowerCase()}`
      : rice
        ? `${variant === 0 ? 'Cozy' : variant === 1 ? garlicLabel : tangyLabel} one-pot ${primary.name.toLowerCase()}`
        : `${variant === 0 ? wokLabel : variant === 1 ? 'Golden pan-tossed' : tangyLabel} ${primary.name.toLowerCase()}${items.length > 1 ? ' & friends' : ''}`
    const cooking = air
      ? [
          {
            title: 'Into the air fryer',
            instruction: `Preheat to 185°C. Toss ${names} with ${portionScale} tbsp ${staples.includes('Cooking oil') ? 'oil' : 'water'}.${staples.includes('Garlic') ? ` Add ${garlicCloves} finely chopped garlic clove${garlicCloves === 1 ? '' : 's'}.` : ''} Arrange in a single layer; cook in batches if needed. Put delicate leaves in a small covered oven-safe dish, never loose near the heating element.`,
            seconds: 0,
          },
          {
            title: 'Let it turn golden',
            instruction: `Air-fry for ${rawProtein ? (seafood ? 10 : 18) : 8} minutes, shaking halfway. ${items.some((i) => i.icon === 'eggs') ? 'Cook beaten eggs in a separate oven-safe ramekin until fully set.' : ''} ${safety}`,
            seconds: rawProtein ? (seafood ? 600 : 1080) : 480,
          },
        ]
      : rice
        ? [
            {
              title: 'Build your one-pot meal',
              instruction: `Place ${names} in the rice cooker with ${100 * portionScale}ml water.${staples.includes('Garlic') ? ` Add ${garlicCloves} sliced garlic clove${garlicCloves === 1 ? '' : 's'}.` : ''} Do not exceed your cooker's capacity; cook in batches if needed. Close the lid and start the cook setting. Use only a model that permits this cooking method.`,
              seconds: 0,
            },
            {
              title: 'Let your cooker do the work',
              instruction: `Cook for ${rawProtein ? (seafood ? 12 : 20) : 10} minutes, stirring once if your model permits. Add water if needed. ${safety} Cooking times vary by appliance; extend as needed.`,
              seconds: rawProtein ? (seafood ? 720 : 1200) : 600,
            },
          ]
        : [
            {
              title: 'Wake up your wok',
              instruction: `Warm a wok over medium-high heat with ${oil}. ${aromatics}${rawProtein ? ` Add ${rawProtein.name.toLowerCase()} first and cook for ${seafood ? '3–5' : '8–10'} minutes, turning frequently.` : ''}`,
              seconds: rawProtein ? (seafood ? 300 : 600) : 30,
            },
            {
              title: 'Here comes the sizzle',
              instruction: `Add ${names}${rawProtein ? ` (keeping the ${rawProtein.name.toLowerCase()} in the pan)` : ''}. Toss for ${rawProtein ? '5' : '5–7'} minutes.${variant === 1 ? ' Let the ingredients sit briefly between tosses to develop golden edges.' : ''} ${safety}`,
              seconds: 300,
            },
          ]
    return {
      id: `${batch}-${variant}`,
      title,
      malayTitle: air
        ? 'Rangup, ringkas, sedap.'
        : rice
          ? 'Satu periuk, penuh rasa.'
          : 'Masak ringkas, rasa hebat.',
      description: `${preferences.spice === 'Pedas' ? 'A little fiery, ' : 'Big on comfort, '}small on effort. A feel-good meal with what’s already in your fridge.`,
      minutes:
        chicken || otherMeat
          ? 25
          : Math.min(preferences.time, rice ? 15 : air ? 15 : 10 + variant * 2),
      servings,
      equipment: preferences.equipment,
      spice: preferences.spice,
      uses,
      staples,
      steps: [
        prep,
        ...cooking,
        {
          title: 'Make it yours, then tuck in',
          instruction: `${variant === 2 && staples.includes('White vinegar') ? `Add ${finishAmount} white vinegar and toss gently.` : flavor} Divide into ${servings} portion${servings === 1 ? '' : 's'} and serve hot. You just turned a few everyday ingredients into a proper home-cooked meal.`,
          seconds: 0,
        },
      ],
      swap:
        staples.includes('White vinegar') && staples.includes('Kicap manis')
          ? 'No black vinegar? Mix 1 tsp white vinegar with ½ tsp kicap manis for a tangy, gently sweet local swap.'
          : 'No kicap manis? Leave it out and let the vegetables shine. Add a little of your usual seasoning only if you have it.',
      rescued,
      savings: (12 + variant * 1.5) * portionScale,
    }
  })
}

export type MealIngredientStatus = {
  key: string
  name: string
  icon: string
  required: number
  available: number
  missing: number
}

function ingredientKey(item: { name: string; icon: string }) {
  const heroIcons = [
    'cabbage',
    'tofu',
    'kangkung',
    'eggs',
    'chicken',
    'tomato',
    'carrot',
    'mushroom',
  ]
  return heroIcons.includes(item.icon) ? item.icon : item.name.trim().toLowerCase()
}

export function getMealAvailability(meal: Meal, pantry: PantryItem[]) {
  const requirements = new Map<string, MealIngredientStatus>()
  for (const use of meal.uses) {
    const key = ingredientKey(use)
    const existing = requirements.get(key)
    if (existing) existing.required += use.grams
    else
      requirements.set(key, {
        key,
        name: use.name,
        icon: use.icon,
        required: use.grams,
        available: 0,
        missing: 0,
      })
  }
  for (const item of pantry) {
    const requirement = requirements.get(ingredientKey(item))
    if (requirement) requirement.available += Math.max(0, item.grams)
  }
  const ingredients = [...requirements.values()].map((item) => ({
    ...item,
    missing: Math.max(0, item.required - item.available),
  }))
  const missing = ingredients.filter((item) => item.missing > 0)
  return { ingredients, missing, ready: missing.length === 0 }
}

export function consumeMealIngredients(meal: Meal, pantry: PantryItem[]) {
  const remaining = new Map(
    getMealAvailability(meal, pantry).ingredients.map((item) => [item.key, item.required]),
  )
  const quantities = new Map<string, number>()
  let rescued = 0
  for (const item of [...pantry].sort((a, b) => a.days - b.days)) {
    const key = ingredientKey(item)
    const used = Math.min(Math.max(0, item.grams), remaining.get(key) ?? 0)
    quantities.set(item.id, Math.max(0, item.grams - used))
    remaining.set(key, Math.max(0, (remaining.get(key) ?? 0) - used))
    if (item.days <= 2) rescued += used
  }
  return {
    pantry: pantry.map((item) => ({ ...item, grams: quantities.get(item.id) ?? item.grams })),
    rescued,
  }
}

export function findMealSuggestions(
  selected: PantryItem[],
  pantry: PantryItem[],
  preferences: Preferences,
  staples: string[],
  batch: string,
): Meal[] {
  if (!selected.length) return []
  const chosen = [
    ...new Map(
      [...selected].sort((a, b) => a.days - b.days).map((item) => [ingredientKey(item), item]),
    ).values(),
  ]
  const results = makeDemoMeals(chosen, preferences, staples, `${batch}-wok`)
  const combinations = new Set([chosen.map(ingredientKey).sort().join('|')])
  const addCombination = (items: PantryItem[]) => {
    const unique = [...new Map(items.map((item) => [ingredientKey(item), item])).values()]
    const signature = unique.map(ingredientKey).sort().join('|')
    if (combinations.has(signature) || results.length >= 18) return
    combinations.add(signature)
    const hasRawMeat = unique.some(
      (item) => item.icon === 'chicken' || ['Beef', 'Pork'].includes(item.name),
    )
    if (hasRawMeat && preferences.time < 25) return
    const variant = results.length % 3
    const meal = makeDemoMeals(unique, preferences, staples, `${batch}-${results.length}`)[variant]
    const technique =
      preferences.equipment === 'Air Fryer'
        ? 'air-fryer bowl'
        : preferences.equipment === 'Rice Cooker'
          ? 'one-pot bowl'
          : 'pan-toss'
    const flavor =
      variant === 0 && staples.includes('Garlic')
        ? 'Garlic'
        : variant === 2 && staples.includes('White vinegar')
          ? 'Tangy'
          : 'Homestyle'
    meal.title = `${flavor} ${unique.map((item) => item.name.toLowerCase()).join(' & ')} ${technique}`
    meal.rescued = consumeMealIngredients(meal, pantry).rescued
    results.push(meal)
  }
  const anchor = chosen[0]
  const extras = parseReceiptText('BROCCOLI 300G\nBAYAM 200G\nBAWANG BESAR 500G')
  for (const extra of extras) addCombination([anchor, extra])
  for (const item of chosen) addCombination([item])
  for (let i = 0; i < chosen.length; i++)
    for (let j = i + 1; j < chosen.length; j++) addCombination([chosen[i], chosen[j]])
  const catalog = [...pantry.filter((item) => item.grams > 0), ...initialPantry, ...extras]
  for (const item of catalog) addCombination([anchor, item])
  for (const item of catalog) addCombination([...chosen.slice(0, 2), item])
  const ranked = results.map((meal) => ({
    ...meal,
    rescued: consumeMealIngredients(meal, pantry).rescued,
  }))
  return ranked.sort((a, b) => {
    const aStatus = getMealAvailability(a, pantry)
    const bStatus = getMealAvailability(b, pantry)
    return (
      Number(bStatus.ready) - Number(aStatus.ready) ||
      aStatus.missing.length - bStatus.missing.length ||
      b.rescued - a.rescued ||
      a.minutes - b.minutes
    )
  })
}

const sampleMeal = makeDemoMeals(
  initialPantry.filter((i) => ['cabbage', 'tofu'].includes(i.id)),
  defaultPreferences,
  starterStaples,
  'community',
)[0]
export const communitySamples: ChefCard[] = [
  {
    id: 'sample-aina',
    meal: { ...sampleMeal, title: 'Crispy garlic cabbage', rescued: 350, savings: 14.5 },
    note: 'Extra garlic, extra crispy edges. The best kind of 15-minute dinner.',
    shared: true,
    date: 'Sample Chef Card',
    chef: 'Aina Z.',
  },
  {
    id: 'sample-daniel',
    meal: {
      ...makeDemoMeals(
        initialPantry.filter((i) => i.id === 'tofu'),
        { ...defaultPreferences, equipment: 'Air Fryer' },
        starterStaples,
        'community-tofu',
      )[0],
      title: 'Golden air-fryer tauhu',
      rescued: 300,
      savings: 12,
    },
    note: 'Patted the tauhu really dry. That’s the secret to the crunch.',
    shared: true,
    date: 'Sample Chef Card',
    chef: 'Daniel T.',
  },
]
