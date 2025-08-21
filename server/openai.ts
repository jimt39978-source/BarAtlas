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

  // Use much smaller batches for better AI compliance
  const BATCH_SIZE = 4; // Very small batches = better compliance
  const batches: Array<{name: string, missing: string[]}[]> = [];
  
  // Create batches: prioritize 1-ingredient recipes, then 2-ingredient
  // RANDOMIZE to avoid alphabetical bias - ensures we get recipes from across the alphabet
  const oneIngredient = needs.filter(n => n.missing.length === 1)
    .sort(() => Math.random() - 0.5); // Shuffle array
  const twoIngredient = needs.filter(n => n.missing.length === 2)
    .sort(() => Math.random() - 0.5); // Shuffle array
  
  // Split into much smaller batches
  for (let i = 0; i < oneIngredient.length; i += BATCH_SIZE) {
    batches.push(oneIngredient.slice(i, i + BATCH_SIZE));
  }
  for (let i = 0; i < twoIngredient.length; i += 2) { // Only 2 per batch for 2-ingredient recipes
    batches.push(twoIngredient.slice(i, i + 2));
  }
  
  console.log(`🔄 Created ${batches.length} batches from ${needs.length} total candidate recipes`);
  console.log(`📊 Batch sizes: ${batches.map((b, i) => `Batch ${i+1}: ${b.length} recipes`).join(', ')}`);
  
  // STAGE 1: Process more batches for full alphabet coverage
  // STAGE 2: Will filter best candidates in applyTwists()
  // Process ALL batches to guarantee complete A-Z coverage
  const maxBatches = batches.length; // Process ALL available batches for guaranteed complete coverage
  console.log(`🎯 Two-stage approach: Processing ALL ${maxBatches} batches (${needs.length} total recipes) for guaranteed A-Z coverage`);
  
  const allTwists: any[] = [];
  for (let i = 0; i < maxBatches; i++) {
    const batchRecipes = batches[i].map(r => r.name).join(', ');
    console.log(`🎯 Batch ${i + 1} recipes: ${batchRecipes}`);
    
    try {
      const batchTwists = await processSingleBatch(inventoryNames, batches[i], i + 1);
      console.log(`✅ Batch ${i + 1} returned ${batchTwists.length} twists`);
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
You are a precise cocktail expert. Return ONLY valid JSON.
For each recipe, provide EXACTLY the required number of substitutions (1 or 2).
NEVER return empty substitutions array [].

CRITICAL SUBSTITUTION RULES - THESE ARE ABSOLUTE PROHIBITIONS:

1. ALCOHOL BOUNDARY - NEVER CROSS:
   - Alcoholic ingredients → ONLY alcoholic substitutions
   - Non-alcoholic ingredients → ONLY non-alcoholic substitutions
   - FORBIDDEN: champagne→sparkling water, vodka→tonic water, vermouth→coffee

2. SPECIFIC PROHIBITED SWAPS - NEVER DO THESE:
   - Grenadine ≠ Simple Syrup (grenadine is pomegranate-flavored, simple syrup is just sweet)
   - Champagne/Sparkling Wine ≠ White Wine (different carbonation and style)
   - Kahlúa ≠ Non-coffee liqueurs (Kahlúa is coffee-specific, don't use for fruit/herbal liqueurs)
   - Fernet ≠ Campari (completely different herbal profiles and bitterness)
   - Campari ≠ Orange Bitters (Campari is aperitif liqueur, bitters are concentrated flavoring)
   - St-Germain ≠ Grand Marnier (elderflower vs orange, completely different flavor profiles)
   - Tonic Water ≠ Ginger Beer (different flavor profiles - quinine vs ginger)
   - Lemon Juice ≠ Grapefruit Juice (lemon is tart/bright, grapefruit is bitter/complex)
   - Sambuca ≠ Absinthe (sambuca is anise liqueur ~38% ABV, absinthe is high-proof ~70% ABV)
   - Green Chartreuse ≠ Sambuca (complex herbal vs simple anise flavor)
   - Dry Sherry ≠ Cocchi Americano (sherry is fortified wine, Cocchi is quinquina aperitif)
   - Citrus juices must match citrus type: lime≠lemon≠grapefruit≠orange

3. SPIRIT CATEGORY BOUNDARIES:
   - Whiskey family: whiskey↔bourbon↔scotch↔rye (ONLY within whiskey family)
   - Clear spirits: gin↔vodka (but NOT gin↔tequila)
   - Aged spirits stay with aged spirits of similar families
   - FORBIDDEN: tequila≠brandy, cognac≠scotch, rum≠tequila

4. LIQUEUR STRICT MATCHING:
   - Coffee liqueurs ONLY with coffee liqueurs (Kahlúa↔Tia Maria, never→sambuca)
   - Citrus liqueurs ONLY with citrus liqueurs of same citrus type
   - Herbal liqueurs ONLY with similar herbal profiles and strength
   - Anise liqueurs (sambuca, pastis) ONLY with other anise liqueurs
   - High-proof spirits (absinthe 70% ABV) NEVER substitute for lower-proof (sambuca 38% ABV)
   - FORBIDDEN: elderflower≠orange, coffee≠fruit, herbal≠citrus, sambuca≠absinthe

5. APERITIF/WINE BOUNDARIES:
   - Vermouth types: sweet↔sweet, dry↔dry (within vermouth family only)
   - Aperitif wines: Lillet↔Cocchi Americano (both quinquina aperitifs)
   - Fortified wines: sherry↔port↔madeira (NEVER cross to quinquina aperitifs)
   - Sparkling wines ONLY with sparkling wines
   - NEVER cross wine→spirits or spirits→wine
   - FORBIDDEN: dry sherry≠Cocchi Americano (fortified wine vs quinquina aperitif)

6. SYRUP/SWEETENER SPECIFICITY:
   - Flavored syrups (grenadine, orgeat) are NOT interchangeable with simple syrups
   - Simple syrup↔honey syrup↔agave syrup (for pure sweetening only)
   - Flavored sweeteners keep their flavor identity

CONFIDENCE SCORING GUIDE - BE VERY CONSERVATIVE:
- 0.8-0.9: Perfect match within same subcategory (bourbon→rye whiskey, Lillet Blanc→Cocchi Americano)
- 0.7: Good match within same category (scotch→bourbon, dry gin→vodka)
- 0.6: Acceptable match with flavor differences (lime juice→lemon juice)
- 0.5: Questionable match across subcategories (use sparingly)
- 0.4 and below: Poor matches that should be rejected 
- 0.5-0.6: Acceptable match with flavor difference but same function (lime→lemon juice)
- 0.4: Poor match, different categories but some compatibility (only if no better options)
- 0.3: Very poor match, use ONLY when absolutely no alternatives exist in inventory

IMPORTANT: If making prohibited swaps (grenadine→simple syrup, campari→orange bitters, etc.), 
automatically assign confidence 0.3 and clearly state it's a poor match in the note.

Aim for confidence 0.6+ whenever possible. Use 0.3-0.4 only when truly no good substitution exists.

Use only items from the provided inventory. Be intelligent about substitution quality.`.trim();

  const user = `
Inventory (exact names): [${inventoryNames.join(", ")}]

Batch ${batchNumber} recipes needing substitutions:
${JSON.stringify(batchNeeds, null, 2)}

Return JSON ONLY in this exact format:
{
  "twists": [
    {
      "name": "Recipe Name",
      "substitutions": [
        { "for":"Missing Item", "using":"Inventory Item", "confidence": 0.7, "note":"reason" }
      ]
    }
  ]
}

EXAMPLES - GOOD SUBSTITUTIONS (FOLLOW THESE):
{"name":"Gold Rush","substitutions":[{"for":"Bourbon","using":"Scotch Whisky (Single Malt)","confidence":0.7,"note":"both whiskeys, similar profile"}]}
{"name":"South Slope","substitutions":[{"for":"Aperol","using":"Campari","confidence":0.7,"note":"both Italian bitter aperitifs"},{"for":"Lillet Blanc","using":"Cocchi Americano","confidence":0.8,"note":"both fortified aperitif wines"}]}

EXAMPLES - BAD SUBSTITUTIONS (NEVER DO THESE):
❌ {"name":"Tequila Sunrise","substitutions":[{"for":"Grenadine","using":"Simple Syrup","confidence":0.3,"note":"poor match, loses pomegranate flavor"}]}
❌ {"name":"French 75","substitutions":[{"for":"Champagne","using":"White Wine","confidence":0.3,"note":"poor match, loses carbonation"}]}
❌ {"name":"White Russian","substitutions":[{"for":"Kahlúa","using":"St-Germain","confidence":0.3,"note":"poor match, elderflower vs coffee"}]}
❌ {"name":"Negroni","substitutions":[{"for":"Campari","using":"Orange Bitters","confidence":0.3,"note":"poor match, liqueur vs concentrated bitters"}]}

When forced to make poor substitutions, always use confidence 0.3 and explain the mismatch clearly.

CRITICAL RULES - MUST FOLLOW:
- NEVER return empty substitutions array []
- For recipes missing 1 item: provide EXACTLY 1 substitution (not 0, not 2)
- For recipes missing 2 items: provide EXACTLY 2 substitutions (not 0, not 1)  
- RESPECT ALCOHOL/NON-ALCOHOL BOUNDARIES: Never substitute champagne→sparkling water, vodka→coffee, etc.
- STAY WITHIN CATEGORIES: spirits→spirits, liqueurs→similar liqueurs, wines→wines
- AVOID TERRIBLE MATCHES: tequila≠apple brandy, elderflower≠apricot, lime≠blackberry
- Use confidence 0.6+ for good matches, 0.3-0.5 for poor/cross-category matches
- If no reasonable substitution exists, use confidence 0.3 and explain the poor match
- Examples of GOOD substitutions: Lillet Blanc→Cocchi Americano, Aperol→Campari, Bourbon→Scotch Whisky, Vodka→Gin
- Examples of BAD substitutions: Champagne→Sparkling Water, Campari→Coffee, Tequila→Apple Brandy
- Format: {"name":"Recipe","substitutions":[{"for":"Missing","using":"Available","confidence":0.7,"note":"same category, compatible flavor"}]}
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
