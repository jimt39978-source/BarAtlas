import OpenAI from "openai";
import { type Cocktail, twistRespSchema, type TwistResp } from "@shared/schema";
import { recipeLibrary } from "./recipeLibrary";

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

const SYSTEM_MESSAGE = `
You are a creative cocktail expert specializing in variations and twists on classic recipes.
Your job is to create cocktail variations that use ingredient substitutions, flavor twists, or creative interpretations.
Return ONLY valid JSON. No prose, no markdown. Be creative but realistic for home bartending.
`.trim();

const TWIST_SCHEMA = `
Return JSON array of cocktail objects:
[
  {
    "name": "Cocktail Name (descriptive variation name)",
    "ingredients": [
      {"ingredient": "Ingredient Name", "amount": "2", "unit": "oz"}
    ],
    "instructions": ["Step 1", "Step 2"],
    "notes": "Explanation of the twist/substitution",
    "glassware": "rocks|coupe|highball|wine|nick&nora",
    "garnish": "optional garnish",
    "source": "twist"
  }
]
`.trim();

export async function generateTwists(userIngredients: string[], exactMatches: Cocktail[]): Promise<Cocktail[]> {
  console.log("🎭 GENERATING TWISTS 🎭");
  console.log(`User ingredients: ${userIngredients.join(", ")}`);
  console.log(`Exact matches found: ${exactMatches.map(c => c.name).join(", ")}`);

  // Get context of all available recipes for inspiration
  const recipeNames = recipeLibrary.getRecipeNames();
  
  const userMessage = `
Create 3-5 creative cocktail TWISTS using these ingredients: ${userIngredients.join(", ")}

Guidelines:
- Create variations, riffs, or creative interpretations of classic cocktails
- Use substitutions that make sense (e.g., vodka → gin, simple syrup → honey, lemon → lime)
- Avoid exact matches already found: ${exactMatches.map(c => c.name).join(", ")}
- Draw inspiration from these classic recipes: ${recipeNames.slice(0, 20).join(", ")}
- Be creative but realistic for home bartending
- Explain the twist/substitution in the "notes" field

Examples of good twists:
- "Honey Bee's Knees" (Gin, honey, lemon - twist on Bee's Knees)
- "Smoky Negroni" (using mezcal instead of gin)
- "Winter Gimlet" (using rosemary simple syrup)

Return JSON array per the schema. Focus on cocktails the user can actually make with their ingredients.
`.trim();

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: SYSTEM_MESSAGE },
        { role: "developer", content: TWIST_SCHEMA },
        { role: "user", content: userMessage }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7, // Higher creativity for twists
      max_tokens: 1500
    });

    const content = response.choices[0].message.content;
    if (!content) throw new Error("No content received from OpenAI");

    console.log("🔎 RAW TWIST JSON:", content);

    const parsed = JSON.parse(content);
    
    // Handle both array and object responses
    let twists: any[] = [];
    if (Array.isArray(parsed)) {
      twists = parsed;
    } else if (parsed.twists && Array.isArray(parsed.twists)) {
      twists = parsed.twists;
    } else if (parsed.cocktails && Array.isArray(parsed.cocktails)) {
      twists = parsed.cocktails;
    }

    // Validate and format twists
    const validTwists: Cocktail[] = twists.map(twist => ({
      name: twist.name || "Unnamed Twist",
      ingredients: twist.ingredients || [],
      instructions: twist.instructions || ["Build and serve"],
      notes: twist.notes,
      glassware: twist.glassware,
      garnish: twist.garnish,
      source: "twist" as const
    }));

    console.log(`✅ Generated ${validTwists.length} twists`);
    return validTwists;

  } catch (error) {
    console.error("Error generating twists:", error);
    // Return empty array on error rather than breaking the whole flow
    return [];
  }
}

// Enhanced substitution function for cocktail recipes
export async function openaiProposeSubs(
  inventoryNames: string[],
  needs: { name: string; missing: string[] }[]
): Promise<TwistResp> {
  const system = `
You are a precise, friendly cocktail expert. Respond with ONLY valid JSON.
You will be given a user inventory (exact names) and cocktails that are 1–2 required items short (garnishes omitted).
Propose sensible substitutions so each missing item is covered by exactly one inventory item.
Use only items present in the inventory. If a recipe cannot be fully covered, return an empty list for that recipe.
No prose outside JSON.`.trim();

  const user = `
Inventory (exact names): [${inventoryNames.join(", ")}]

Recipes needing subs:
${JSON.stringify(needs, null, 2)}

Return JSON ONLY in this shape:
{
  "twists": [
    {
      "name": "String",
      "substitutions": [
        { "for":"Missing Item", "using":"Inventory Item", "confidence": 0.0, "note":"why it works" }
      ]
    }
  ]
}

Guidance (examples, optional to use):
- Espresso ↔ Cold Brew Coffee (0.8)
- Cocchi Americano ↔ Lillet Blanc (0.8)
- Triple Sec ↔ Cointreau ↔ Grand Marnier (0.8)
- Dry Vermouth ↔ Bianco Vermouth (0.7)
- Club Soda ↔ Sparkling Water (1.0)
- Campari ↔ Aperol (0.5; sweeter/less bitter)
- Bourbon ↔ Rye (0.8)
`.trim();

  const resp = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    temperature: 0.2,
    // @ts-ignore seed may be ignored on older SDKs
    seed: 7,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ],
    max_tokens: 1200
  });

  const raw = resp.choices[0].message.content ?? "{}";
  // Log for debugging:
  console.log("🔎 AI subs raw:", raw);

  const parsed = JSON.parse(raw);
  // Temporary: bypass schema validation to debug
  return parsed as TwistResp;
}
