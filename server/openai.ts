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

// Enhanced substitution function with multi-batch processing
export async function openaiProposeSubs(
  inventoryNames: string[],
  needs: { name: string; missing: string[] }[]
): Promise<TwistResp> {
  
  // Debug: Check if important cocktails are in candidates
  const importantCocktails = ['South Slope', 'White Negroni'];
  importantCocktails.forEach(name => {
    const candidate = needs.find(n => n.name === name);
    if (candidate) {
      console.log(`✅ ${name} found: missing ${candidate.missing.join(', ')}`);
    } else {
      console.log(`❌ ${name} NOT found in candidates`);
    }
  });

  // Process in multiple smaller batches for better reliability
  const BATCH_SIZE = 6; // Smaller batches = more reliable
  const batches: Array<{name: string, missing: string[]}[]> = [];
  
  // Create batches: prioritize 1-ingredient recipes, then 2-ingredient
  const oneIngredient = needs.filter(n => n.missing.length === 1);
  const twoIngredient = needs.filter(n => n.missing.length === 2);
  
  // Split into batches
  for (let i = 0; i < oneIngredient.length; i += BATCH_SIZE) {
    batches.push(oneIngredient.slice(i, i + BATCH_SIZE));
  }
  for (let i = 0; i < twoIngredient.length; i += Math.floor(BATCH_SIZE/2)) {
    batches.push(twoIngredient.slice(i, i + Math.floor(BATCH_SIZE/2)));
  }
  
  console.log(`🔄 Processing ${batches.length} batches with ${needs.length} total recipes`);
  
  // Process first 3 batches (can increase later)
  const allTwists: any[] = [];
  for (let i = 0; i < Math.min(3, batches.length); i++) {
    try {
      const batchTwists = await processSingleBatch(inventoryNames, batches[i], i + 1);
      allTwists.push(...batchTwists);
    } catch (error) {
      console.error(`❌ Batch ${i + 1} failed:`, error);
    }
  }
  
  return { twists: allTwists };
}

// Process a single batch of cocktail substitution requests
async function processSingleBatch(
  inventoryNames: string[],
  batchNeeds: { name: string; missing: string[] }[],
  batchNumber: number
): Promise<any[]> {
  const system = `
You are a precise, friendly cocktail expert. Respond with ONLY valid JSON.
You will be given a user inventory (exact names) and cocktails that are 1–2 required items short (garnishes omitted).
Propose sensible substitutions so each missing item is covered by exactly one inventory item.
Use only items present in the inventory. If a recipe cannot be fully covered, return an empty list for that recipe.
No prose outside JSON.`.trim();

  const user = `
Inventory (exact names): [${inventoryNames.join(", ")}]

Batch ${batchNumber} recipes needing substitutions:
${JSON.stringify(batchNeeds, null, 2)}

Return JSON ONLY in this shape:
{
  "twists": [
    {
      "name": "Recipe Name",
      "substitutions": [
        { "for":"Missing Item 1", "using":"Inventory Item", "confidence": 0.8, "note":"why it works" },
        { "for":"Missing Item 2", "using":"Inventory Item", "confidence": 0.7, "note":"why it works" }
      ]
    }
  ]
}

CRITICAL RULES:
- For recipes missing 2 items, provide EXACTLY 2 substitutions
- For recipes missing 1 item, provide EXACTLY 1 substitution  
- Use these specific substitutions: Lillet Blanc→Cocchi Americano (0.8), Aperol→Campari (0.5)
- Only use items from the inventory above
- For 2-ingredient recipes, provide BOTH substitutions
- Example: {"name":"Recipe","substitutions":[{"for":"Item1","using":"Available1","confidence":0.7,"note":"why"},{"for":"Item2","using":"Available2","confidence":0.8,"note":"why"}]}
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
  console.log("🔎 AI subs raw:", raw.substring(0, 500) + "...");

  try {
    const parsed = JSON.parse(raw);
    return parsed.twists || [];
  } catch (parseError) {
    console.error(`❌ Batch ${batchNumber} JSON parsing failed:`, parseError);
    return [];
  }
}

/**
 * 1) Disambiguate "uncertain" items from vision into canonical items in our allowed list.
 *    Input: candidates of form { label_text, candidates[{name,confidence}] }
 *    Output: { resolved: [{label_text, chosen, rationale}], rejects: [...] }
 */
export async function openaiDisambiguateUncertain(
  allowedNames: string[],
  uncertain: Array<{ label_text: string; candidates: { name: string; confidence: number }[] }>
) {
  if (!uncertain.length) return { resolved: [], rejects: [] };

  const system = `You map ambiguous bar label hints to a SINGLE canonical ingredient from an allowed list. 
Return ONLY JSON. If a confident choice isn't possible, return {} for that item. Do not invent names.`;

  const user = `
Allowed ingredient names (pick ONE per item, if possible):
[${allowedNames.map(n => JSON.stringify(n)).join(", ")}]

Items to resolve:
${JSON.stringify(uncertain, null, 2)}

Return JSON ONLY:
{
  "resolved": [
    { "label_text": "String", "chosen": "Allowed Name", "rationale": "Short reason" }
  ],
  "rejects": [
    { "label_text": "String", "reason": "why no confident match" }
  ]
}
`;

  const r = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    temperature: 0.0,
    max_tokens: 600,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  });

  return JSON.parse(r.choices[0].message.content || `{"resolved":[],"rejects":[]}`);
}

/**
 * 2) Classify unknown brand strings into our catalog:
 *    a) Prefer exact allowed item if it exists (e.g., "Cocchi Americano").
 *    b) Else choose best-fit canonical type (e.g., "Japanese Whisky", "Sweet Vermouth (Rosso)").
 *    c) Special case: wine — if varietal unknown, return "Red Wine" or "White Wine".
 */
export async function openaiClassifyUnknowns(
  allowedNames: string[],
  unknownLabels: string[]
) {
  if (!unknownLabels.length) return { additions: [] };

  const system = `Classify unknown bar labels into a canonical cocktail ingredient from an allowed list.
Return ONLY JSON. Prefer an exact allowed item if you can confidently map brand->canonical.
If no exact allowed item exists, choose the closest sensible allowed category.
If label suggests wine but varietal is unclear, return "Red Wine" or "White Wine".
Do not invent items outside the allowed list.`;

  const user = `
Allowed ingredient names (choose ONLY from these):
[${allowedNames.map(n => JSON.stringify(n)).join(", ")}]

Unknown labels to classify:
${JSON.stringify(unknownLabels, null, 2)}

Return JSON ONLY:
{
  "additions": [
    { "label": "String", "mapped_to": "Allowed Name", "confidence": 0.0, "note": "Short reason" }
  ]
}
`;

  const r = await openai.chat.completions.create({
    model: "gpt-4o",
    response_format: { type: "json_object" },
    temperature: 0.0,
    max_tokens: 800,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  });

  return JSON.parse(r.choices[0].message.content || `{"additions":[]}`);
}
