
import OpenAI from "openai";

import type {
  PantryItem,
  Preferences,
  Meal
} from '@/lib/data/types'

const chatModelName = "ilmu-mini-v3.3"
const ocrModelName = "ilmu-vision-v1.3"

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
): Promise<Omit<PantryItem, 'id'>[]> {
  try {
    const prompt = `
            You are an ingredient extraction assistant for DapurMate,
            a Malaysian home cooking application.

            Extract actual food ingredients from this receipt:

            ${receiptText}

            Rules:
            - Ignore non-food products.
            - Ignore prices, discounts and taxes.
            - Convert product descriptions into common ingredient names.
            - Provide Malaysian local names when possible.
            - Never invent quantities or weights.
            - If weight is unknown, use 0.
            - Categorize ingredients as Vegetables, Protein or Pantry.
            - Estimate typical fridge shelf life in whole days.
            - Do not create IDs or icons.
            
            Return ONLY a valid JSON object matching this structure:
            {
                "items": [
                    {
                        "name": "Chicken Breast",
                        "localName": "Dada Ayam",
                        "grams": 500,
                        "category": "Protein"
                        "days": 5
                    }
                ]
            }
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
    if (!Array.isArray(parsed.items)) {
      throw new Error("Invalid AI response: items must be an array");
    }

    return parsed.items as Omit<PantryItem, 'id'>[];

  } catch (error) {
    throw new Error("Unable to extract receipt ingredients. Please try again.");
  }
}
