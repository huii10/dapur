
import OpenAI from "openai";
import { z } from 'zod'

import type {
  Category,
  PantryItem,
  Preferences,
  Meal,
  ReceiptIngredientDraft,
} from '@/lib/data/types'

const chatModelName = "ilmu-mini-v3.3"
const ocrModelName = "ilmu-vision-v1.3"

const ReceiptIngredientSchema = z.object({
  originalDescription: z.string().trim().min(1).max(200),
  name: z.string().trim().min(1).max(100),
  localName: z.string().trim().max(100).default(''),
  scientificName: z.string().trim().max(160).nullable().default(null),
  aliases: z.array(z.object({
    name: z.string().trim().min(1).max(100),
    language: z.string().trim().min(2).max(12),
  })).max(15).default([]),
  ingredientKind: z.enum(['biological', 'packaged_product']),
  productIdentity: z.string().trim().max(160).nullable().default(null),
  quantityDescription: z.string().trim().max(80).nullable().default(null),
  grams: z.number().int().min(0).max(10_000),
  categoryId: z.string().uuid(),
  days: z.number().int().min(0).max(365),
})

const agentClient = new OpenAI({
  apiKey: process.env.AGENT_API_KEY,
  baseURL: process.env.AGENT_BASE_URL,
});

// Generate meals from available ingredients
export async function generateMealFromIngredients(
  selected: string[],
  staples: string[],
  preferences: Preferences,
  pantry: PantryItem[],
  batch: string,
): Promise<Omit<Meal, 'id'>[]> {
  try {
    const prompt = `
      You are a Malaysian home-cooking assistant for an app called DapurMate.
      Create 6 practical meal suggestions using the user's ingredients.

      Rules:
      - Prioritize using these expiring ingredients first: ${JSON.stringify(selected)}
      - Available pantry stock: ${JSON.stringify(pantry)}
      - Available basic staples: ${staples.join(", ")}
      - Max cooking time: ${preferences.time} minutes
      - Preferred equipment: ${preferences.equipment}
      - Preferred servings: ${preferences.servings}
      - Preferred spice level: ${preferences.spice}
      - Prioritize ingredients that are expiring soon.
      - Provide realistic ingredient quantities in grams.
      - Include the matching pantry ingredient ID and icon in "uses".
      - Use the user's preferred equipment, servings and spice level.
      - Keep cooking time within the maximum time specified.
      - Provide a suitable Malay translation for "malayTitle".
      - Write a short and appetizing description.
      - Each preparation step must have a short title, detailed instruction and estimated duration in seconds.
      - Divide cooking instructions into practical, sequential steps.
      - The total step durations should reasonably correspond to the cooking time.
      - "swap" should suggest a practical ingredient substitution.
      - "rescued" should represent the total grams of pantry ingredients used.
      - "savings" should represent estimated money saved in RM.
      - Do not invent pantry ingredient IDs or icon filenames.

      Return ONLY a valid JSON object matching this exact structure:
      {
        "meals": [
          {
            "title": "Meal Name",
            "malayTitle": "Malay Meal Name",
            "description": "Short meal description",
            "minutes": 15,
            "servings": ${preferences.servings},
            "equipment": "${preferences.equipment}",
            "spice": "${preferences.spice}",
            "uses": [
              {
                "id": "pantry-item-id",
                "name": "Ingredient Name",
                "grams": 200,
                "icon": "ingredient.webp"
              }
            ],
            "staples": [
              "Cooking oil",
              "Salt"
            ],
            "steps": [
              {
                "title": "Prepare ingredients",
                "instruction": "Wash and cut the ingredients.",
                "seconds": 120
              },
              {
                "title": "Cook ingredients",
                "instruction": "Heat oil and cook the ingredients until tender.",
                "seconds": 300
              },
              {
                "title": "Serve",
                "instruction": "Season and serve immediately.",
                "seconds": 60
              }
            ],
            "swap": "Use another suitable ingredient if unavailable.",
            "rescued": 200,
            "savings": 5.50
          }
        ]
      }
    `;

    const response = await agentClient.chat.completions.create({
      model: chatModelName,
      response_format: {
        type: "json_object",
      },
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: "You output strictly valid JSON matching the requested schema.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const raw = response.choices[0]?.message?.content;

    if (!raw) {
      throw new Error("AI returned an empty response");
    }

    const parsed = JSON.parse(raw);

    if (!Array.isArray(parsed.meals)) {
      throw new Error("Invalid AI response: meals must be an array");
    }

    return parsed.meals as Omit<Meal, 'id'>[]

  } catch (error) {
    console.error("Meal generation error:", error);

    throw new Error("Unable to generate meal suggestions. Please try again.");
  }
}


// Extract text from receipt image
export async function extractReceiptText(
  file: File,
): Promise<string> {
  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const base64 = buffer.toString("base64");

    const mimeType = file.type || "image/jpeg";


    const prompt = `
      Extract purchased product line items from this shopping receipt.

      Rules:
      - Extract product names only.
      - Include quantities and units when available.
      - Include product weights when explicitly stated.
      - Ignore prices, taxes, discounts and totals.
      - Ignore store information and payment details.
      - Ignore promotional messages and receipt headers.
      - Preserve original product descriptions.
      - Do not guess missing information.
      - Do not classify products as food or non-food.

      Return the extracted product list as plain text only.
    `;


    const response = await agentClient.chat.completions.create({
      model: ocrModelName,
      temperature: 0,
      messages: [
        {
          role: "system",
          content: "You are a receipt OCR assistant. Extract all readable text accurately. Do not guess missing information.",
        },
        {
          role: "user",
          content: [
            {
              type: "text",
              text: prompt,
            },
            {
              type: "image_url",
              image_url: {
                url: `data:${mimeType};base64,${base64}`,
              },
            },
          ],
        },
      ],
    });

    const text = response.choices[0]?.message?.content;

    if (!text) {
      throw new Error("Unable to extract receipt text");
    }

    return text;

  } catch (error) {
    throw new Error("Unable to process receipt image. Please try again.");
  }
}

// Convert receipt text into structured ingredients
export async function extractReceiptIngredients(
  receiptText: string,
  categories: Category[],
): Promise<ReceiptIngredientDraft[]> {
  try {
    if (!categories.length) throw new Error('No grocery categories are configured')
    const prompt = `
      Extract food ingredients and edible packaged products from the receipt text.
      Preserve each exact source line in originalDescription. Ignore non-food items,
      prices, taxes, discounts, totals, and store details. Standardize name to a
      concise common ingredient/product name. Add Malay and English aliases when
      confidently known; use language tags such as en and ms. Use a scientific
      name only when the species is confidently identifiable; otherwise null.
      Mark biological ingredients as biological. Mark branded or formulated food
      products as packaged_product and identify them by their product name; never
      invent a scientific name for a packaged product. If a quantity is printed,
      preserve it in quantityDescription and convert it to grams only when the
      unit conversion is reliable. If quantity is not printed, estimate the
      average single-purchase amount a Malaysian consumer typically buys for
      that product: use the average ordinary retail pack size for packaged goods
      or the average piece, bunch, or market purchase amount for fresh produce.
      Set grams to that estimated amount when reasonable and prefix quantityDescription with
      "Typical purchase estimate:" to distinguish it from receipt data. Return
      grams 0 and quantityDescription null only when a useful estimate is not
      supportable. Never claim an estimate was printed or change originalDescription.
      Choose categoryId only from the available categories listed here; choose
      the closest fit. Estimate typical storage days. Return at most 50 items,
      as JSON with an items array matching:
      ${JSON.stringify(categories.map(({ id, name }) => ({ id, name })))}
      {"originalDescription":"...","name":"...","localName":"...",
      "scientificName":null,"aliases":[{"name":"...","language":"ms"}],
      "ingredientKind":"biological","productIdentity":null,
      "quantityDescription":"Typical purchase estimate: about 250 g",
      "grams":250,"categoryId":"${categories[0].id}","days":5}

      Receipt text:\n${receiptText.slice(0, 12000)}
        `;

    const response = await agentClient.chat.completions.create({
      model: chatModelName,
      temperature: 0,
      response_format: {
        type: "json_object",
      },
      messages: [
        {
          role: "system",
          content: "You output strictly valid JSON matching the requested schema.",
        },
        {
          role: "user",
          content: prompt,
        },
      ],
    });

    const raw = response.choices[0]?.message?.content;
    if (!raw) {
      throw new Error("AI returned an empty ingredient response");
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.items)) throw new Error('Invalid AI response: items must be an array')

    const items = z.array(ReceiptIngredientSchema).max(50).parse(parsed.items)
    const categoryIds = new Set(categories.map((category) => category.id))
    if (items.some((item) => !categoryIds.has(item.categoryId))) {
      throw new Error('Agent returned an unknown grocery category')
    }

    return items.map((item) => ({
      ...item,
      scientificName: item.ingredientKind === 'biological'
        && item.scientificName
        && /^[A-Z][a-z-]+(?:\s(?:[a-z][a-z-]+|×|[A-Z][a-z-]+)){1,3}$/.test(item.scientificName)
        ? item.scientificName
        : null,
      productIdentity: item.ingredientKind === 'packaged_product'
        ? item.productIdentity || item.name
        : null,
      localName: item.localName || item.name,
      icon: null,
    }))

  } catch (error) {
    throw new Error("Unable to extract receipt ingredients. Please try again.");
  }
}
