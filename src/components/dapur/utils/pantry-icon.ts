const ingredientImages: Array<{ aliases: string[]; image: string }> = [
  { aliases: ['tomato', 'tomatoes'], image: 'tomato.webp' },
  { aliases: ['tofu', 'bean curd'], image: 'tofu.webp' },
  { aliases: ['mushroom', 'mushrooms', 'shiitake', 'oyster mushroom'], image: 'mushroom.webp' },
  { aliases: ['kangkung', 'kangkong', 'water spinach'], image: 'kangkung.webp' },
  { aliases: ['egg', 'eggs', 'telur'], image: 'eggs.webp' },
  { aliases: ['chicken', 'ayam'], image: 'chicken.webp' },
  { aliases: ['carrot', 'carrots', 'lobak merah'], image: 'carrot.webp' },
  { aliases: ['cabbage', 'kubis'], image: 'cabbage.webp' },
]

function normalizeIngredientName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function ingredientImageForName(name: string) {
  const normalizedName = normalizeIngredientName(name)

  return (
    ingredientImages.find(({ aliases }) =>
      aliases.some((alias) => ` ${normalizedName} `.includes(` ${alias} `)),
    )?.image ?? null
  )
}
