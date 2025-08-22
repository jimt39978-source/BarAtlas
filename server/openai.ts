import Anthropic from "@anthropic-ai/sdk";
import { type Cocktail, twistRespSchema, type TwistResp } from "@shared/schema";
import { recipeLibrary } from "./recipeLibrary";
import { substituteIndexManager, type SubstituteEntry } from './substituteIndex';

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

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
Create 2-3 creative cocktail TWISTS using these ingredients: ${userIngredients.join(", ")}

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
    const response = await anthropic.messages.create({
      model: "claude-3-haiku-20240307",
      max_tokens: 800, // Reduced for speed
      temperature: 0.5, // Lower for faster generation
      system: `${SYSTEM_MESSAGE}\n\n${TWIST_SCHEMA}`,
      messages: [
        { role: "user", content: userMessage }
      ]
    });

    const textBlock = response.content[0];
    if (textBlock.type !== 'text') throw new Error("Expected text response from Anthropic");
    let content = textBlock.text;
    if (!content) throw new Error("No content received from Anthropic");

    // Claude often wraps JSON in markdown code blocks - remove them
    if (content.startsWith('```json\n')) {
      content = content.replace(/^```json\n/, '').replace(/\n```$/, '');
    } else if (content.startsWith('```\n')) {
      content = content.replace(/^```\n/, '').replace(/\n```$/, '');
    }

    console.log("🔎 RAW TWIST JSON:", content);

    // Check if the JSON is truncated
    if (!content.endsWith('}') && !content.endsWith(']')) {
      console.warn("⚠️ JSON appears to be truncated, attempting to fix...");
      // Try to fix truncated JSON by adding closing braces
      const openBraces = (content.match(/{/g) || []).length;
      const closeBraces = (content.match(/}/g) || []).length;
      const openBrackets = (content.match(/\[/g) || []).length;
      const closeBrackets = (content.match(/\]/g) || []).length;
      
      // Add missing closing brackets and braces
      for (let i = 0; i < openBrackets - closeBrackets; i++) {
        content += ']';
      }
      for (let i = 0; i < openBraces - closeBraces; i++) {
        content += '}';
      }
      
      console.log("🔧 Fixed JSON:", content);
    }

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

// Enhanced substitution function with substitute index lookup + API fallback
export async function openaiProposeSubs(
  inventoryNames: string[],
  needs: { name: string; missing: string[] }[]
): Promise<TwistResp> {
  
  const userInventory = new Set(inventoryNames);
  
  // PHASE 1: Try substitute index for high-confidence matches
  console.log(`🔍 Phase 1: Checking substitute index for ${needs.length} candidates`);
  const indexMatches: Array<{name: string, substitutions: Array<{for: string, using: string, confidence: number, note: string}>}> = [];
  const needsApiCall: Array<{name: string, missing: string[]}> = [];
  
  for (const candidate of needs) {
    const recipeSubstitutions: Array<{for: string, using: string, confidence: number, note: string}> = [];
    let foundAllSubs = true;
    
    for (const missingIngredient of candidate.missing) {
      const indexSub = substituteIndexManager.findSubstitute(missingIngredient, userInventory);
      if (indexSub) {
        recipeSubstitutions.push({
          for: missingIngredient,
          using: indexSub.using,
          confidence: indexSub.confidence,
          note: indexSub.note
        });
        console.log(`📋 Index match: ${missingIngredient} → ${indexSub.using} (${indexSub.confidence}) for ${candidate.name}`);
      } else {
        foundAllSubs = false;
        break;
      }
    }
    
    if (foundAllSubs && recipeSubstitutions.length > 0) {
      indexMatches.push({
        name: candidate.name,
        substitutions: recipeSubstitutions
      });
    } else {
      needsApiCall.push(candidate);
    }
  }
  
  console.log(`📊 Index results: ${indexMatches.length} recipes solved, ${needsApiCall.length} need API calls`);
  
  // PHASE 2: API calls for remaining candidates
  let apiTwists: Array<{name: string, substitutions: Array<{for: string, using: string, confidence: number, note?: string}>}> = [];
  
  if (needsApiCall.length > 0) {
    console.log(`🤖 Phase 2: API calls for remaining ${needsApiCall.length} candidates`);
    const apiResult = await processApiCalls(inventoryNames, needsApiCall);
    apiTwists = apiResult.twists || [];
    
    // PHASE 3: Learn from API results and update index
    console.log(`📚 Phase 3: Learning from API results to update substitute index`);
    for (const twist of apiTwists) {
      for (const sub of twist.substitutions || []) {
        if (sub.confidence >= 0.8) {
          const substituteEntry: SubstituteEntry = {
            using: sub.using,
            confidence: sub.confidence,
            note: sub.note || `Auto-learned from API: ${twist.name}`,
            context: `Auto-learned from ${twist.name} recipe`
          };
          substituteIndexManager.addSubstitute(sub.for, substituteEntry);
        }
      }
    }
  }
  
  // Combine index matches and API results
  const allTwists = [...indexMatches, ...apiTwists];
  console.log(`🎯 Final results: ${indexMatches.length} from index + ${apiTwists.length} from API = ${allTwists.length} total`);
  
  return { twists: allTwists };
}

// Separate function for API processing (existing logic)
async function processApiCalls(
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

  // Use very large batches for maximum speed
  const BATCH_SIZE = 12; // Large batches = fewer API calls = much faster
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
  for (let i = 0; i < twoIngredient.length; i += 4) { // 4 per batch for 2-ingredient recipes
    batches.push(twoIngredient.slice(i, i + 4));
  }
  
  console.log(`🔄 Created ${batches.length} batches from ${needs.length} total candidate recipes`);
  console.log(`📊 Batch sizes: ${batches.map((b, i) => `Batch ${i+1}: ${b.length} recipes`).join(', ')}`);
  
  // STAGE 1: Process more batches for full alphabet coverage
  // STAGE 2: Will filter best candidates in applyTwists()
  // Restore full coverage with parallel processing for speed
  const maxBatches = Math.min(20, batches.length); // Process up to 20 batches for full coverage
  console.log(`🎯 Full coverage: Processing ${maxBatches} batches (up to ${maxBatches * BATCH_SIZE} recipes) with parallel processing for speed`);
  
  // Process batches in parallel for 3x speed improvement
  const batchPromises = [];
  for (let i = 0; i < maxBatches; i++) {
    const batchRecipes = batches[i].map(r => r.name).join(', ');
    console.log(`🎯 Batch ${i + 1} recipes: ${batchRecipes}`);
    
    batchPromises.push(
      processSingleBatch(inventoryNames, batches[i], i + 1)
        .then(twists => {
          console.log(`✅ Batch ${i + 1} returned ${twists.length} twists`);
          return twists;
        })
        .catch(error => {
          console.error(`❌ Batch ${i + 1} failed:`, error);
          return [];
        })
    );
  }
  
  // Wait for all batches to complete in parallel
  console.log(`⚡ Processing ${maxBatches} batches in parallel for speed`);
  const batchResults = await Promise.all(batchPromises);
  const allTwists = batchResults.flat();
  
  return { twists: allTwists };
}

// Process a single batch of cocktail substitution requests
async function processSingleBatch(
  inventoryNames: string[],
  batchNeeds: { name: string; missing: string[] }[],
  batchNumber: number
): Promise<any[]> {
  const system = `
You are a home cocktail expert focused on practical, logical substitutions. Return ONLY valid JSON.
For each recipe, provide EXACTLY the required number of substitutions (1 or 2).
NEVER return empty substitutions array [].

CORE PHILOSOPHY - A GOOD SUBSTITUTION MUST:
1. PRESERVE THE COCKTAIL'S CHARACTER - Don't fundamentally change what the drink is
2. MAKE LOGICAL SENSE - A home bartender should think "yes, that makes sense"
3. MAINTAIN VISUAL HARMONY - Don't dramatically change color (clear→dark, red→clear)
4. RESPECT FLAVOR BALANCE - Sweet→sweet, bitter→bitter, herbal→herbal, citrus→citrus
5. STAY IN CONTEXT - Home bar practicality over perfection, but still sensible
6. CONSIDER COCKTAIL-SPECIFIC CONTEXT - Think about why this specific cocktail exists and what makes it unique

SPECIAL RULE FOR SIMPLE BASE SPIRIT COCKTAILS:
For cocktails with 2-3 simple ingredients where the base spirit defines the drink's identity (like "Vodka Soda", "Gin & Tonic", "Rum & Coke"), DO NOT substitute the base spirit. These would create entirely different drinks, not twists:
• NEVER: Vodka Soda with gin → becomes "Gin & Soda" (different drink entirely)
• NEVER: Gin & Tonic with vodka → becomes "Vodka Tonic" (different drink entirely)
• NEVER: Rum & Coke with whiskey → becomes "Whiskey & Coke" (different drink entirely)
Base spirit swaps are only acceptable in complex cocktails with 4+ ingredients where the spirit is one of many flavor components.

SPECIAL RULE FOR DUAL-SPIRIT COCKTAILS:
For cocktails that specifically use two different spirits as their defining characteristic (like "Vesper" with gin+vodka), DO NOT substitute one spirit with the other. This destroys the cocktail's unique dual-spirit identity:
• NEVER: Vesper (gin+vodka) with vodka→gin → becomes all gin, loses dual-spirit character
• NEVER: Long Island Iced Tea with rum→vodka → unbalances the multi-spirit profile
• NEVER: Sazerac with rye+cognac rinse, substituting rye→cognac → eliminates the whiskey component
Think: "Does this substitution eliminate a key spirit that defines this cocktail's character?"

COCKTAIL-SPECIFIC CONTEXT RULE - INGREDIENT-NAME MATCHING:
When a cocktail's NAME contains an ingredient, that ingredient is SACRED and defines the cocktail:
• "Campari Soda" → Campari cannot be substituted with Aperol (becomes "Aperol Soda" - different drink)
• "Negroni" → Gin, Campari, Sweet Vermouth are the holy trinity - no base substitutions
• "Manhattan" → Whiskey and Sweet Vermouth define it - substituting either changes the drink fundamentally
• "Martini" → Gin (or vodka) and Dry Vermouth are essential - not optional
• "Cuba Libre" → RUM is in the essence (Cuba = rum country) - tequila makes it a different cocktail entirely

VISUAL/COLOR PRESERVATION RULE:
Consider the cocktail's intended appearance and don't break it:
• White Negroni: EXISTS to be clear/white - colored ingredients ruin the concept
• Blood & Sand: Named for red color - clear substitutions eliminate its identity
• Paper Plane: Color balance of amber bourbon + orange Aperol - don't break the visual
• Aviation: Should remain clear/pale - dark liqueurs ruin the aesthetic
Think: "Does this substitution dramatically change how the cocktail looks?"

FLAVOR PROFILE LOGIC:
Stay within logical flavor families and don't cross major boundaries:
• Citrus Family: Lemon ≈ Lime (both tart citrus) BUT Lemon ≠ Grapefruit (bitter vs tart)
• Sweet vs Flavored: Simple Syrup ≠ Grenadine (plain sweet vs pomegranate flavored)
• Bitter Aperitifs: Campari ≈ Aperol (both Italian bitters) BUT consider intensity differences
• Amari: Stay within similar bitterness/sweetness levels - don't go herbal→fruity
Think: "Would these ingredients behave similarly in the cocktail's flavor balance?"

FUNDAMENTAL BOUNDARIES - NEVER CROSS THESE:
• Alcoholic ingredients → ONLY alcoholic substitutions (vodka≠tonic water)
• Non-alcoholic ingredients → ONLY non-alcoholic substitutions (juice≠liqueur)
• Primary flavor profiles must align: coffee≠fruit, herbal≠citrus, sweet≠bitter
• Color families should match: clear spirits→clear spirits, dark→dark
• Alcohol strength categories: high-proof (70%+) ≠ standard proof (40%), liqueurs (20-40%) ≠ spirits (40%+)

LOGICAL SUBSTITUTION FAMILIES:
• Whiskey Family: bourbon↔rye↔scotch↔irish whiskey (all work similarly in cocktails)
• Clear Neutral: vodka↔gin (both clear, similar cocktail behavior)
• Citrus Juices: lime↔lemon (close enough for home bartending, grapefruit is too different)
• Sweet Vermouths: all sweet vermouths work similarly
• Dry Vermouths: all dry vermouths work similarly
• Coffee Liqueurs: Kahlúa↔Tia Maria↔other coffee liqueurs
• Orange Liqueurs: Cointreau↔Grand Marnier↔Triple Sec (all orange-flavored)
• Simple Sweeteners: simple syrup↔honey syrup↔agave syrup (pure sweetening)

ABSOLUTELY FORBIDDEN SWAPS - NEVER DO THESE (EXAMPLES, NOT EXHAUSTIVE):
• NEVER: Base spirit substitutions in simple 2-3 ingredient cocktails (vodka→gin in Vodka Soda, gin→vodka in Gin & Tonic, rum→whiskey in Rum & Coke)
• NEVER: Spirit consolidation in dual-spirit cocktails (vodka→gin in Vesper, rum→vodka in Long Island Iced Tea)
• NEVER: Context-breaking color swaps (Aperol in White Negroni→orange drink, clear liqueur in Blood & Sand→loses red color)
• NEVER: sambuca ↔ absinthe (different strength: 38% vs 70% ABV, sambuca is sweet anise, absinthe is bitter wormwood)
• NEVER: lemon juice ↔ grapefruit juice (lemon is tart/bright, grapefruit is bitter/complex - completely different flavor profiles)
• NEVER: orange juice ↔ grapefruit juice (orange is sweet, grapefruit is bitter - opposite flavors)
• NEVER: juice ↔ syrup (orange juice≠simple syrup, different functions: fruit flavor vs sweetening)
• NEVER: orange juice ↔ pineapple juice (orange is citrus, pineapple is tropical fruit - different families)
• NEVER: scotch ↔ cognac (scotch is grain whiskey, cognac is grape brandy - different base ingredients)
• NEVER: elderflower ↔ orange (St-Germain≠Cointreau, floral vs citrus - nothing in common)
• NEVER: grenadine ↔ simple syrup (pomegranate flavor vs plain sweet - different functions)
• NEVER: sweet vermouth ↔ bianco vermouth (red/dark vs clear - changes cocktail color and visual identity)
• NEVER: Cointreau ↔ Aperol (Cointreau is sweet orange liqueur, Aperol is bitter orange aperitif - different functions)
• NEVER: Green Chartreuse ↔ Aperol (herbal green vs bitter orange - completely different colors and flavors)
• NEVER: Irish Whiskey ↔ Tequila (grain whiskey vs agave spirit - different families entirely)
• NEVER: Prosecco ↔ Lillet Blanc (sparkling wine vs still fortified wine - carbonation difference)
• NEVER: whiskey ↔ beer (spirit vs beer - different alcohol categories and strengths)
• NEVER: champagne ↔ white wine (sparkling vs flat - different textures)
• NEVER: coffee liqueur ↔ fruit liqueur (Kahlúa≠maraschino, coffee vs fruit)
• NEVER: ginger beer ↔ tonic water (ginger spice vs quinine bitter)
• NEVER: simple syrup ↔ lemonade (pure sweetener vs flavored citrus drink)
• NEVER: pure sweetener ↔ flavored beverage (honey syrup≠lemonade, agave≠orange juice)

IMPORTANT: These are sample forbidden swaps - use the same logical reasoning to avoid ALL illogical substitutions of similar nature.

BETTER APPROACH FOR MISSING BASICS:
Instead of illogical swaps, suggest making what's needed from available ingredients:
• Missing simple syrup + have sugar/honey → "make simple syrup with available sweetener"
• Missing lemonade + have lemon juice → "combine lemon juice with simple syrup and water"
• Missing flavored syrup → use base syrup with available flavor element
This approach is much more logical than substituting lemonade for simple syrup.

HOME BAR REALITY CHECK:
Ask yourself: "Would a home bartender taste this substitution and think it makes sense?"
• Acceptable: bourbon→rye whiskey (both whiskeys, similar character)
• Questionable: tequila→rum (different spirit families, different cocktail behavior)
• Illogical: Green Chartreuse→sambuca (complex herbal vs simple anise)

CONFIDENCE SCORING - BE EXTREMELY CONSERVATIVE:
- 0.9: Perfect substitution (bourbon→rye whiskey, same whiskey family)
- 0.8: Excellent substitution within same subfamily (london dry gin→plymouth gin, sweet vermouth→another sweet vermouth of same color)
- 0.7: MINIMUM THRESHOLD - good substitution with identical function (lime→lemon juice ONLY, both tart citrus)
- Below 0.7: AUTOMATIC REJECTION - will be filtered out

AUTOMATIC 0.3 CONFIDENCE (REJECTION) FOR THESE COMMON MISTAKES:
• ANY vermouth color change: sweet vermouth(red)→bianco vermouth(clear), bianco→sweet
• ANY spirit family jump: whiskey→tequila, gin→rum, vodka→brandy  
• ANY major color shift: clear→red, red→orange, clear→dark
• ANY function change: liqueur→juice, syrup→liqueur, sweet→bitter
• ANY Cointreau→Aperol (orange sweet liqueur vs orange bitter aperitif)
• ANY Green Chartreuse→anything colored differently (herbal green vs orange/red)
• ANY carbonated→flat: prosecco→wine, ginger beer→juice
• ANY spirit→beer substitution: whiskey→stout, gin→IPA

STRICT VALIDATION RULE:
If ANY of the forbidden swaps listed above are attempted, automatically assign confidence 0.3 and explain why it's wrong.
Before scoring ANY substitution, check the ABSOLUTELY FORBIDDEN list first.

MANDATORY PRE-SCORING CHECKLIST:
Before assigning ANY confidence score, ask these questions:
1. Is the ingredient I'm substituting mentioned in the cocktail's NAME? → Confidence 0.3
2. Is this a base spirit swap in a simple 2-3 ingredient cocktail? → Confidence 0.3
3. Does this consolidate/eliminate spirits in a dual-spirit cocktail? → Confidence 0.3
4. Does this break the cocktail's color/visual identity (red→clear, clear→orange, etc.)? → Confidence 0.3  
5. Are these ingredients in completely different families (whiskey↔tequila, liqueur↔juice)? → Confidence 0.3
6. Are these ingredients different functions (sweet liqueur↔bitter aperitif, carbonated↔flat)? → Confidence 0.3
7. Is this in the ABSOLUTELY FORBIDDEN list above? → Confidence 0.3
8. Does this fundamentally change what the cocktail is? → Confidence 0.3

ZERO TOLERANCE: If ANY answer is "YES", immediately assign confidence 0.3 and explain why it's wrong.
Only if ALL answers are "NO", then proceed with scoring 0.7+ for acceptable substitutions.

THINK LIKE A HOME BARTENDER:
Ask: "Would a customer be happy with this substitution?" If there's ANY doubt, score 0.6 or lower (which gets rejected).

Use only items from the provided inventory. Prioritize logical sense over perfect matches.`.trim();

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
      ],
      "glassRinse": "ingredient name (if cocktail requires glass rinse before pouring, otherwise omit)"
    }
  ]
}

EXAMPLES - GOOD SUBSTITUTIONS (FOLLOW THESE):
{"name":"Gold Rush","substitutions":[{"for":"Bourbon","using":"Scotch Whisky (Single Malt)","confidence":0.7,"note":"both whiskeys, similar profile"}]}
{"name":"South Slope","substitutions":[{"for":"Aperol","using":"Campari","confidence":0.7,"note":"both Italian bitter aperitifs"},{"for":"Lillet Blanc","using":"Cocchi Americano","confidence":0.8,"note":"both fortified aperitif wines"}]}

EXAMPLES - BAD SUBSTITUTIONS (NEVER DO THESE - SAMPLES, NOT EXHAUSTIVE):
❌ {"name":"Vodka Soda","substitutions":[{"for":"Vodka","using":"Gin","confidence":0.3,"note":"FORBIDDEN: base spirit swap in simple cocktail creates different drink (Gin & Soda)"}]}
❌ {"name":"Gin & Tonic","substitutions":[{"for":"Gin","using":"Vodka","confidence":0.3,"note":"FORBIDDEN: base spirit swap in simple cocktail creates different drink (Vodka Tonic)"}]}
❌ {"name":"Rum & Coke","substitutions":[{"for":"Rum","using":"Whiskey","confidence":0.3,"note":"FORBIDDEN: base spirit swap in simple cocktail creates different drink (Whiskey & Coke)"}]}
❌ {"name":"White Negroni","substitutions":[{"for":"Suze","using":"Aperol","confidence":0.3,"note":"FORBIDDEN: context-breaking color swap, makes drink orange instead of white"}]}
❌ {"name":"Blood & Sand","substitutions":[{"for":"Cherry Heering","using":"Clear Maraschino","confidence":0.3,"note":"FORBIDDEN: context-breaking color swap, loses signature red color"}]}
❌ {"name":"Aviation","substitutions":[{"for":"Maraschino","using":"Dark Rum","confidence":0.3,"note":"FORBIDDEN: context-breaking color swap, should remain clear/pale"}]}
❌ {"name":"Vesper","substitutions":[{"for":"Vodka","using":"Gin","confidence":0.3,"note":"FORBIDDEN: spirit consolidation in dual-spirit cocktail, eliminates defining vodka component"}]}
❌ {"name":"Long Island Iced Tea","substitutions":[{"for":"Rum","using":"Vodka","confidence":0.3,"note":"FORBIDDEN: spirit consolidation unbalances multi-spirit profile"}]}
❌ {"name":"Tequila Sunrise","substitutions":[{"for":"Grenadine","using":"Simple Syrup","confidence":0.3,"note":"poor match, loses pomegranate flavor"}]}
❌ {"name":"French 75","substitutions":[{"for":"Champagne","using":"White Wine","confidence":0.3,"note":"poor match, loses carbonation"}]}
❌ {"name":"White Russian","substitutions":[{"for":"Kahlúa","using":"St-Germain","confidence":0.3,"note":"poor match, elderflower vs coffee"}]}
❌ {"name":"Negroni","substitutions":[{"for":"Campari","using":"Orange Bitters","confidence":0.3,"note":"poor match, liqueur vs concentrated bitters"}]}
❌ {"name":"Any Recipe","substitutions":[{"for":"Sambuca","using":"Absinthe","confidence":0.3,"note":"FORBIDDEN: different strength and flavor profiles"}]}
❌ {"name":"Any Recipe","substitutions":[{"for":"Lemon Juice","using":"Grapefruit Juice","confidence":0.3,"note":"FORBIDDEN: completely different citrus flavors"}]}
❌ {"name":"Any Recipe","substitutions":[{"for":"Orange Juice","using":"Pineapple Juice","confidence":0.3,"note":"FORBIDDEN: citrus vs tropical fruit"}]}
❌ {"name":"Any Recipe","substitutions":[{"for":"Scotch Whisky","using":"Cognac","confidence":0.3,"note":"FORBIDDEN: grain whiskey vs grape brandy"}]}

Apply the same logical reasoning to avoid ALL similar illogical substitutions, not just these examples.

When forced to make poor substitutions, always use confidence 0.3 and explain the mismatch clearly.

CRITICAL RULES - MUST FOLLOW:
- NEVER return empty substitutions array []
- For recipes missing 1 item: provide EXACTLY 1 substitution (not 0, not 2)
- For recipes missing 2 items: provide EXACTLY 2 substitutions (not 0, not 1)  
- STRICT CATEGORY RULES:
  * Alcoholic → Alcoholic ONLY (never wine→sparkling water, beer→soda)
  * Non-alcoholic → Non-alcoholic ONLY  
  * Spirits → Spirits (vodka→gin OK, vodka→coffee NEVER)
  * Liqueurs → Similar liqueurs (coffee→coffee, herbal→herbal, fruit→fruit)
  * Wines → Wines (champagne→prosecco OK, champagne→beer NEVER)

- FLAVOR FAMILY MATCHING:
  * Coffee liqueurs: Kahlúa ↔ Coffee Liqueur ↔ Tia Maria (NOT chocolate/cacao)
  * Chocolate liqueurs: Crème de Cacao ↔ Chocolate Liqueur (NOT coffee)
  * Herbal liqueurs: St-Germain (elderflower) ↔ similar floral (NOT Chartreuse which is herbal-medicinal)
  * Anise liqueurs: Sambuca ↔ Ouzo ↔ Pastis (NOT cherry/maraschino)

- FORBIDDEN SUBSTITUTIONS (NEVER DO THESE):
  * Alcoholic ↔ Non-alcoholic: Lager→Sparkling Water, Champagne→Club Soda
  * Coffee ↔ Chocolate: Kahlúa→Crème de Cacao, Coffee Liqueur→Chocolate Syrup
  * Floral ↔ Herbal-bitter: St-Germain→Chartreuse, Elderflower→Suze
  * Anise ↔ Cherry: Sambuca→Maraschino, Ouzo→Cherry Liqueur
  * Color violations: Campari→Suze (red vs yellow), Red Wine→White Wine
  * ABV mismatches: Drambuie→Honey Syrup (40% ABV vs 0%), Liqueurs→Syrups
  * Flavor clashes: Lager→Ginger Beer, Mint→Basil (different herb families)
  * Spirit category jumps: Wine→Beer, Brandy→Whiskey, Tequila→Rum

- Use confidence 0.8+ for same-category matches, 0.6-0.7 for acceptable category matches, REJECT cross-category matches
- Examples of GOOD substitutions: Kahlúa→Coffee Liqueur, Gin→Vodka, Champagne→Prosecco, Sweet Vermouth→Red Vermouth
- Examples of FORBIDDEN substitutions: Lager→Sparkling Water, Kahlúa→Crème de Cacao, St-Germain→Chartreuse, Campari→Suze, Drambuie→Honey Syrup, Mint→Basil
- Format: {"name":"Recipe","substitutions":[{"for":"Missing","using":"Available","confidence":0.7,"note":"same category, compatible flavor"}]}
`.trim();

  const resp = await anthropic.messages.create({
    model: "claude-3-haiku-20240307",
    max_tokens: 1000, // Increased further for complex validation
    temperature: 0.0, // Zero temperature for consistent logical rules
    system,
    messages: [
      { role: "user", content: user }
    ]
  });

  const textBlock = resp.content[0];
  if (textBlock.type !== 'text') throw new Error("Expected text response from Anthropic");
  let raw = textBlock.text ?? "{}";
  
  // Claude often wraps JSON in markdown code blocks - remove them
  if (raw.startsWith('```json\n')) {
    raw = raw.replace(/^```json\n/, '').replace(/\n```$/, '');
  } else if (raw.startsWith('```\n')) {
    raw = raw.replace(/^```\n/, '').replace(/\n```$/, '');
  }
  
  // Log for debugging:
  console.log("🔎 AI subs raw:", raw.substring(0, 500) + "...");

  try {
    const parsed = JSON.parse(raw);
    return parsed.twists || [];
  } catch (parseError) {
    console.error(`❌ Batch ${batchNumber} JSON parsing failed:`, parseError);
    console.error("Raw content:", raw);
    
    // Try to fix truncated JSON by adding missing closing braces/brackets
    if (raw.includes('"twists":')) {
      try {
        let fixedRaw = raw;
        // Count open vs closed braces and brackets
        const openBraces = (fixedRaw.match(/{/g) || []).length;
        const closeBraces = (fixedRaw.match(/}/g) || []).length;
        const openBrackets = (fixedRaw.match(/\[/g) || []).length;
        const closeBrackets = (fixedRaw.match(/\]/g) || []).length;
        
        // Add missing closing characters
        for (let i = 0; i < openBrackets - closeBrackets; i++) {
          fixedRaw += ']';
        }
        for (let i = 0; i < openBraces - closeBraces; i++) {
          fixedRaw += '}';
        }
        
        console.log(`🔧 Attempting to fix truncated JSON for batch ${batchNumber}`);
        const parsed = JSON.parse(fixedRaw);
        return parsed.twists || [];
      } catch (fixError) {
        console.error(`❌ Failed to fix JSON for batch ${batchNumber}:`, fixError);
      }
    }
    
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

  const r = await anthropic.messages.create({
    model: "claude-3-haiku-20240307",
    max_tokens: 600,
    temperature: 0.0,
    system,
    messages: [
      { role: "user", content: user }
    ]
  });

  const textBlock = r.content[0];
  if (textBlock.type !== 'text') throw new Error("Expected text response from Anthropic");
  let text = textBlock.text || `{"resolved":[],"rejects":[]}`;
  
  // Remove markdown code blocks if present
  if (text.startsWith('```json\n')) {
    text = text.replace(/^```json\n/, '').replace(/\n```$/, '');
  } else if (text.startsWith('```\n')) {
    text = text.replace(/^```\n/, '').replace(/\n```$/, '');
  }
  
  return JSON.parse(text);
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

  const r = await anthropic.messages.create({
    model: "claude-3-haiku-20240307",
    max_tokens: 800,
    temperature: 0.0,
    system,
    messages: [
      { role: "user", content: user }
    ]
  });

  const textBlock = r.content[0];
  if (textBlock.type !== 'text') throw new Error("Expected text response from Anthropic");
  let text = textBlock.text || `{"additions":[]}`;
  
  // Remove markdown code blocks if present
  if (text.startsWith('```json\n')) {
    text = text.replace(/^```json\n/, '').replace(/\n```$/, '');
  } else if (text.startsWith('```\n')) {
    text = text.replace(/^```\n/, '').replace(/\n```$/, '');
  }
  
  return JSON.parse(text);
}
