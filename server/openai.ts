import OpenAI from "openai";
import { cocktailCategoriesSchema, type CocktailCategories } from "@shared/schema";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_MESSAGE = `
You are a precise, friendly cocktail expert. Return ONLY valid JSON that matches the required structure.
Create cocktails a home bartender can make with their current inventory. Prefer well-known specs and classic ratios;
be sensible when improvising. If caffeine/egg/dairy appears, include a safety note. Units are ounces (oz) and dashes.
No prose outside JSON. No markdown.
`.trim();

const DEVELOPER_MESSAGE = `
Rules:
- Use ONLY the schema provided below (no extra keys).
- Choose cocktails primarily from the given candidate list; pick only those that can be made or are 1–2 items away.
- "Ready to Pour": all required ingredients present (garnish optional).
- "Twist It": all required present but you used a sensible substitution; mention the swap in notes.
- "Almost There": 1–2 required ingredients missing; MUST list them in "missingIngredients".
- Keep instructions short, numbered, and realistic. No invented ingredients.
- Output JSON only.

Schema (shape, not JSON Schema):
{
  "readyToPour": [
    {
      "name": "Cocktail Name",
      "ingredients": [
        {"ingredient":"Ingredient Name","amount":"2","unit":"oz"}
      ],
      "instructions": ["1. ...","2. ..."],
      "notes": "Optional tips/safety/substitution note",
      "glassware": "rocks|coupe|highball|wine|nick&nora",
      "garnish": "optional string",
      "missingIngredients": [] // always [] in Ready to Pour
    }
  ],
  "twistIt": [ /* same item shape; note the substitution in 'notes' */ ],
  "almostThere": [
    /* same item shape BUT include exact missing items:
       "missingIngredients": ["Sparkling Wine"] */
  ]
}
`.trim();

// Keep this short and targeted; add/remove as you grow.
const CANDIDATE_COCKTAILS = [
  // Spirit-forward
  "Negroni", "Americano", "Dry Martini", "Vodka Martini", "Vesper",
  // Highballs
  "Gin and Tonic", "Vodka Soda", "Campari Soda",
  // Spritz/Aperitifs
  "Aperol Spritz", "Lillet Spritz",
  // Modern
  "Espresso Martini",
  // (Will be ignored if core spirits are missing)
  "Old Fashioned", "Manhattan", "Whiskey Sour", "Cosmopolitan", "Margarita", "Mojito", "Daiquiri", "Moscow Mule"
];

export async function generateCocktails(ingredients: string[]): Promise<CocktailCategories> {
  console.log("🍸 INGREDIENT LIST START 🍸");
  ingredients.forEach((ingredient, i) => console.log(`${i + 1}. ${ingredient}`));
  console.log(`Total ingredient count: ${ingredients.length}`);
  console.log("🍸 INGREDIENT LIST END 🍸");

  const userMessage = `
Using the list of ingredients provided, analyze possible cocktails from the candidate list and split them into 3 categories.

Three buckets:
1) Ready to Pour – 100% match (all required ingredients in inventory; garnish optional).
2) Twist It – substitutions allowed (e.g., fresh espresso → cold brew; note the swap in "notes").
3) Almost There – missing 1–2 required ingredients (populate "missingIngredients" with exact items).

Inventory: ${ingredients.join(", ")}

Candidate cocktails: ${CANDIDATE_COCKTAILS.join(", ")}

Be comprehensive but realistic: prioritize classics (IBA) and popular modern drinks. Include simple highballs if applicable.
Return ONLY JSON per the schema in the developer message. No prose.
`.trim();

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: SYSTEM_MESSAGE },
        { role: "developer", content: DEVELOPER_MESSAGE },
        { role: "user", content: userMessage }
      ],
      response_format: { type: "json_object" },
      temperature: 0.2,     // lower for debug determinism
      max_tokens: 2200,
      // @ts-ignore: 'seed' is available on newer APIs; harmless if ignored
      seed: 7
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error("No content received from OpenAI");

    // Log raw for debugging
    console.log("🔎 RAW MODEL JSON:", content);

    const parsed = JSON.parse(content);
    const validated: CocktailCategories = cocktailCategoriesSchema.parse(parsed);
    return validated;

  } catch (error) {
    console.error("Error generating cocktails:", error);
    throw new Error("Failed to generate cocktails: " + (error instanceof Error ? error.message : "Unknown error"));
  }
}
