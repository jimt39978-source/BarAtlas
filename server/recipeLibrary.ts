import { readFileSync } from "fs";
import { join } from "path";
import { type Recipe, type Cocktail, recipeSchema } from "@shared/schema";

class RecipeLibrary {
  private recipes: Recipe[] = [];
  // Performance optimization: Pre-computed lookup tables
  private recipeRequiredIngredients: Map<string, string[]> = new Map();

  constructor() {
    this.loadRecipes();
  }

  private loadRecipes() {
    try {
      const recipePath = join(process.cwd(), "attached_assets", "recipes_library_1755823841460.json");
      let rawFileContent = readFileSync(recipePath, "utf-8");
      
      // Comprehensive fix for all encoding issues
      rawFileContent = rawFileContent
        // Unicode replacement character
        .replace(/\uFFFD/g, '-')
        // Smart apostrophes and quotes
        .replace(/'/g, "'")
        .replace(/'/g, "'")
        .replace(/"/g, '"')
        .replace(/"/g, '"')
        // Special characters
        .replace(/…/g, '...')
        .replace(/–/g, '-')
        .replace(/—/g, '-')
        .replace(/â€™/g, "'")     // Another encoding for apostrophe
        .replace(/â€œ/g, '"')     // Another encoding for left quote
        .replace(/â€\u009d/g, '"') // Another encoding for right quote
        .replace(/Ã¢â‚¬â„¢/g, "'") // Yet another apostrophe encoding
        .replace(/Ã¢â‚¬Å"/g, '"')  // Left quote encoding
        .replace(/Ã¢â‚¬\u009d/g, '"') // Right quote encoding
        .replace(/Ã¨/g, 'è')      // Fix accented characters
        .replace(/Ã©/g, 'é')
        .replace(/Ã¡/g, 'á')
        .replace(/Ã­/g, 'í')
        .replace(/Ã³/g, 'ó')
        .replace(/Ãº/g, 'ú')
        .replace(/Ã±/g, 'ñ')
        .replace(/Ã¤/g, 'ä')
        .replace(/Ã¶/g, 'ö')
        .replace(/Ã¼/g, 'ü')
        .replace(/Ã§/g, 'ç')
        // Fix any remaining encoded characters
        .replace(/BÃ©nÃ©dictine/g, 'Bénédictine')
        .replace(/CrÃ¨me/g, 'Crème')
        .replace(/Ã\u0080/g, 'À')
        .replace(/Ã\u0081/g, 'Á')
        .replace(/Ã\u0082/g, 'Â')
        .replace(/Ã\u0083/g, 'Ã');
      
      console.log("🔧 Applied text encoding fixes to recipe data");
      
      const rawRecipeData = JSON.parse(rawFileContent);
      
      // Transform flat ingredient records into complete recipes
      const recipeMap = new Map<string, any>();
      
      for (const record of rawRecipeData) {
        const recipeId = String(record.id);
        
        if (!recipeMap.has(recipeId)) {
          recipeMap.set(recipeId, {
            id: recipeId,
            name: String(record.name),
            glass: record.glass || "rocks",
            ice: record.ice || "cubed ice",
            ingredients: [],
            steps: record.steps ? String(record.steps).split('|').map((s: string) => s.trim()) : [],
            // New tag structure
            strength: record.strength || "Balanced",
            base_spirit: record.base_spirit || "Unknown",
            flavor_palette: record.flavor_palette || "",
            complexity: record.complexity || "Intermediate",
            low_calorie: record.low_calorie || "No"
          });
        }
        
        const recipe = recipeMap.get(recipeId);
        if (record.ingredient_name) {
          recipe.ingredients.push({
            name: record.ingredient_name,
            amount: parseFloat(record.ingredient_amount) || 0,
            unit: record.ingredient_unit || "",
            role: record.ingredient_role || "other",
            optional: record.ingredient_optional === "TRUE"
          });
        }
      }
      
      // Convert to array and validate
      const recipes = Array.from(recipeMap.values());
      this.recipes = recipes.map((recipe: any) => {
        // Fix text encoding issues
        const cleanedRecipe = this.cleanTextEncoding(recipe);
        return recipeSchema.parse(cleanedRecipe);
      });
      
      // Performance optimization: Pre-compute required ingredients for all recipes
      this.precomputeRequiredIngredients();
      
      console.log(`✅ Loaded ${this.recipes.length} recipes from library`);
      
      // Debug: Check if recipes are actually loaded
      if (this.recipes.length === 0) {
        console.error("❌ No recipes were loaded! Check recipe processing.");
      } else {
        console.log(`🔍 First recipe: ${this.recipes[0].name}`);
        
        // Check if Espresso Martini is loaded
        const espressoMartini = this.recipes.find(r => r.name === "Espresso Martini");
        if (espressoMartini) {
          console.log(`✅ Found Espresso Martini recipe with ingredients:`, espressoMartini.ingredients.map(i => `"${i.name}" (${i.optional ? 'optional' : 'required'})`));
        } else {
          console.log(`❌ Espresso Martini not found in loaded recipes`);
          // List all recipe names containing "espresso" or "martini"
          const similarRecipes = this.recipes.filter(r => r.name.toLowerCase().includes('espresso') || r.name.toLowerCase().includes('martini'));
          console.log(`🔍 Similar recipes found:`, similarRecipes.map(r => r.name));
        }
      }
    } catch (error) {
      console.error("Failed to load recipe library:", error);
      this.recipes = [];
    }
  }

  /**
   * Fix text encoding issues with special characters
   */
  private cleanTextEncoding(recipe: any): any {
    const cleanText = (text: string): string => {
      if (typeof text !== 'string') return text;
      
      return text
        // Fix corrupted en-dashes and em-dashes
        .replace(/�/g, '-')
        // Fix corrupted apostrophes and smart quotes
        .replace(/'/g, "'")
        .replace(/'/g, "'")
        .replace(/"/g, '"')
        .replace(/"/g, '"')
        // Fix any other common UTF-8 corruption
        .replace(/…/g, '...')
        .replace(/–/g, '-')
        .replace(/—/g, '-');
    };

    const cleanArray = (arr: any[]): any[] => {
      return arr.map(item => typeof item === 'string' ? cleanText(item) : item);
    };

    return {
      ...recipe,
      name: cleanText(recipe.name),
      steps: Array.isArray(recipe.steps) ? cleanArray(recipe.steps) : cleanText(recipe.steps),
      tags: Array.isArray(recipe.tags) ? cleanArray(recipe.tags) : cleanText(recipe.tags),
      glass: cleanText(recipe.glass),
      ice: cleanText(recipe.ice),
      // Clean ingredient names in the ingredients array
      ingredients: recipe.ingredients.map((ing: any) => ({
        ...ing,
        name: cleanText(ing.name),
        unit: cleanText(ing.unit),
        role: cleanText(ing.role)
      }))
    };
  }

  /**
   * Add ingredient equivalencies that should be treated as the same
   */
  private addIngredientEquivalencies(userIngredientSet: Set<string>) {
    const equivalencies = [
      ['kahlúa', 'coffee liqueur'],
      ['triple sec', 'cointreau', 'grand marnier'],
      ['club soda', 'sparkling water', 'soda water'],
      ['simple syrup', 'sugar syrup'],
      ['standard vodka', 'vodka', 'premium vodka', 'potato vodka'],
      ['london dry gin', 'gin', 'dry gin'],
      ['scotch whisky (single malt)', 'scotch whisky', 'scotch', 'single malt scotch'],
      ['sweet vermouth (rosso)', 'sweet vermouth', 'red vermouth', 'rosso vermouth'],
      // Fruit to juice equivalencies - if user has fruit, they can juice it
      ['lemon', 'lemon juice'],
      ['lime', 'lime juice'],
      ['orange', 'orange juice'],
      ['grapefruit', 'grapefruit juice'],
      ['cranberry', 'cranberry juice']
    ];

    // For each equivalency group, if user has any ingredient, add all variants
    for (const group of equivalencies) {
      const hasAny = group.some(ingredient => userIngredientSet.has(ingredient));
      if (hasAny) {
        group.forEach(ingredient => userIngredientSet.add(ingredient));
      }
    }
  }

  /**
   * Performance optimization: Pre-compute required ingredients for all recipes
   */
  private precomputeRequiredIngredients() {
    // Bar essentials that should never prevent a match/twist
    const barEssentials = new Set([
      'ice', 'ice cubes', 'crushed ice', 'large ice sphere', 'cubed ice',
      'water', 'cold water', 'hot water'
    ]);

    for (const recipe of this.recipes) {
      const requiredIngredients = recipe.ingredients
        .filter(ing => !ing.optional)
        .filter(ing => !barEssentials.has(ing.name.toLowerCase())) // Exclude bar essentials
        .map(ing => ing.name.toLowerCase());
      
      this.recipeRequiredIngredients.set(recipe.id, requiredIngredients);
    }
  }

  /**
   * Find exact matches where user has all required ingredients (OPTIMIZED)
   * (optional ingredients like garnishes are ignored for matching)
   */
  findExactMatches(userIngredients: string[]): Cocktail[] {
    // Pre-convert user ingredients to lowercase once
    const userIngredientSet = new Set(userIngredients.map(ing => ing.toLowerCase()));
    
    // Add ingredient equivalencies that should be treated as the same
    this.addIngredientEquivalencies(userIngredientSet);
    
    const exactMatches: Cocktail[] = [];

    // Optimized loop - use pre-computed required ingredients
    for (const recipe of this.recipes) {
      const requiredIngredients = this.recipeRequiredIngredients.get(recipe.id);
      if (!requiredIngredients) continue;

      // Fast set-based matching - no array operations needed
      const hasAllRequired = requiredIngredients.every(required => 
        userIngredientSet.has(required)
      );

      if (hasAllRequired) {
        // Helper function to fix character encoding
        const fixEncoding = (text: string): string => {
          if (!text) return text;
          return text
            .replace(/\uFFFD/g, '-')
            .replace(/'/g, "'")
            .replace(/'/g, "'")
            .replace(/"/g, '"')
            .replace(/"/g, '"')
            .replace(/…/g, '...')
            .replace(/–/g, '-')
            .replace(/—/g, '-')
            .replace(/â€™/g, "'")
            .replace(/â€œ/g, '"')
            .replace(/â€\u009d/g, '"')
            .replace(/Ã¢â‚¬â„¢/g, "'")
            .replace(/Ã¢â‚¬Å"/g, '"')
            .replace(/Ã¢â‚¬\u009d/g, '"')
            .replace(/Ã¨/g, 'è')
            .replace(/Ã©/g, 'é')
            .replace(/Ã¡/g, 'á')
            .replace(/Ã­/g, 'í')
            .replace(/Ã³/g, 'ó')
            .replace(/Ãº/g, 'ú')
            .replace(/Ã±/g, 'ñ')
            .replace(/Ã¤/g, 'ä')
            .replace(/Ã¶/g, 'ö')
            .replace(/Ã¼/g, 'ü')
            .replace(/Ã§/g, 'ç')
            .replace(/BÃ©nÃ©dictine/g, 'Bénédictine')
            .replace(/CrÃ¨me/g, 'Crème')
            .replace(/Ã\u0080/g, 'À')
            .replace(/Ã\u0081/g, 'Á')
            .replace(/Ã\u0082/g, 'Â')
            .replace(/Ã\u0083/g, 'Ã');
        };

        // Pre-build cocktail object efficiently with encoding fixes
        const cocktail: Cocktail = {
          name: fixEncoding(recipe.name),
          ingredients: recipe.ingredients
            .filter(ing => ing.role !== "garnish") // Exclude garnish from ingredients list
            .map(ing => ({
              ingredient: fixEncoding(ing.name),
              amount: ing.amount.toString(),
              unit: ing.unit
            })),
          instructions: recipe.steps.map(step => fixEncoding(step)),
          glassware: fixEncoding(recipe.glass),
          source: "exact",
          notes: `Ice: ${fixEncoding(recipe.ice)}.`,
          // New tag structure with encoding fixes
          strength: fixEncoding(recipe.strength || ""),
          base_spirit: fixEncoding(recipe.base_spirit || ""),
          flavor_palette: fixEncoding(recipe.flavor_palette || ""),
          complexity: fixEncoding(recipe.complexity || ""),
          low_calorie: recipe.low_calorie
        };

        // Efficiently find garnish (avoid multiple loops) with encoding fix
        const garnish = recipe.ingredients.find(ing => ing.role === "garnish");
        if (garnish) {
          cocktail.garnish = `${fixEncoding(garnish.name)}${garnish.optional ? " (optional)" : ""}`;
        }

        exactMatches.push(cocktail);
      }
    }

    return exactMatches;
  }

  /**
   * Get recipe names for AI prompt context
   */
  getRecipeNames(): string[] {
    return this.recipes.map(recipe => recipe.name);
  }

  /**
   * Get all available ingredients from recipe library
   */
  getAllIngredients(): string[] {
    const ingredientSet = new Set<string>();
    
    this.recipes.forEach(recipe => {
      recipe.ingredients.forEach(ing => {
        ingredientSet.add(ing.name);
      });
    });

    return Array.from(ingredientSet).sort();
  }

  /**
   * Find recipes that are 1-2 ingredients short (candidates for AI twists)
   */
  findTwistCandidates(userIngredients: string[]): Array<{recipe: Recipe, missing: string[]}> {
    const userIngredientSet = new Set(userIngredients.map(ing => ing.toLowerCase()));
    
    // Add ingredient equivalencies
    this.addIngredientEquivalencies(userIngredientSet);
    
    const candidates: Array<{recipe: Recipe, missing: string[]}> = [];
    
    // Bar essentials that should never prevent a match/twist
    const barEssentials = new Set([
      'ice', 'ice cubes', 'crushed ice', 'large ice sphere', 'cubed ice',
      'water', 'cold water', 'hot water'
    ]);

    for (const recipe of this.recipes) {
      const requiredIngredients = recipe.ingredients
        .filter(ing => !ing.optional)
        .filter(ing => !barEssentials.has(ing.name.toLowerCase())) // Exclude bar essentials
        .map(ing => ing.name.toLowerCase());

      const missing = requiredIngredients.filter(required => 
        !userIngredientSet.has(required)
      );

      // Only include recipes missing 1-2 ingredients
      if (missing.length >= 1 && missing.length <= 2) {
        candidates.push({
          recipe,
          missing: missing.map(ing => {
            // Convert back to original case from recipe
            const originalIng = recipe.ingredients.find(i => i.name.toLowerCase() === ing);
            return originalIng ? originalIng.name : ing;
          })
        });
      }
    }

    return candidates;
  }

  /**
   * Apply AI substitutions to create validated twist cocktails
   * STAGE 2: Filter and validate the best candidates from STAGE 1's broader search
   */
  applyTwists(aiResponse: any, candidates: Array<{recipe: Recipe, missing: string[]}>, userInventory: Set<string>, minConfidence: number = 0.5): any[] {
    const validatedTwists: any[] = [];
    const inventoryArray = Array.from(userInventory);

    if (!aiResponse?.twists) return validatedTwists;

    console.log(`🔍 Applying twists - candidates: ${candidates.length}`);
    console.log(`🔍 Applying twists - AI responses: ${aiResponse.twists.length}`);

    for (const twist of aiResponse.twists) {
      const candidate = candidates.find(c => c.recipe.name === twist.name);
      if (!candidate) continue;

      console.log(`🔍 Processing twist: ${twist.name}, substitutions: ${twist.substitutions?.length || 0}`);

      // Check if substitution count matches missing ingredient count
      const missingCount = candidate.missing.length;
      const subsCount = twist.substitutions?.length || 0;

      if (subsCount !== missingCount) {
        console.log(`❌ Substitution count mismatch for ${twist.name}: got ${subsCount}, need ${missingCount}`);
        continue;
      }

      console.log(`✓ Found candidate for ${twist.name}, missing: [${candidate.missing.join(', ')}]`);

      // Validate each substitution
      let allValidSubs = true;
      for (const sub of twist.substitutions || []) {
        console.log(`🔍 Checking substitution: ${sub.for} → ${sub.using} (${sub.confidence})`);
        
        if (sub.confidence < minConfidence) {
          console.log(`❌ Confidence too low: ${sub.confidence} < ${minConfidence}`);
          allValidSubs = false;
          break;
        }
        
        // Rely purely on AI intelligence with enhanced prompting
        
        // Check both exact match and case-insensitive match
        const hasExact = inventoryArray.includes(sub.using);
        const hasInsensitive = inventoryArray.some(item => item.toLowerCase() === sub.using.toLowerCase());
        
        if (!hasExact && !hasInsensitive) {
          console.log(`❌ User doesn't have substitution ingredient: ${sub.using}`);
          console.log(`❌ Available inventory: ${inventoryArray.join(', ')}`);
          allValidSubs = false;
          break;
        }
        
        if (hasInsensitive && !hasExact) {
          console.log(`✅ Found case-insensitive match for: ${sub.using}`);
        }
      }

      if (allValidSubs) {
        // Create twist cocktail with detailed substitution notes
        const substitutionNotes = twist.substitutions.map((sub: any) => 
          `${sub.for} → ${sub.using}${sub.note ? ` (${sub.note})` : ''}`
        ).join(', ');
        
        // Create substitution map for ingredient highlighting
        const substitutionMap = new Map<string, string>();
        twist.substitutions.forEach((sub: any) => {
          substitutionMap.set(sub.for.toLowerCase(), sub.using);
        });
        
        const cocktail = {
          name: candidate.recipe.name,
          ingredients: candidate.recipe.ingredients
            .filter(ing => ing.role !== "garnish") // Exclude garnish from ingredients list
            .map(ing => {
              const originalName = ing.name.toLowerCase();
              const substitution = substitutionMap.get(originalName);
              
              if (substitution) {
                // Highlight the substitution in the ingredient name
                return {
                  ingredient: `${substitution} (substituted for ${ing.name})`,
                  amount: ing.amount.toString(),
                  unit: ing.unit
                };
              }
              
              return {
                ingredient: ing.name,
                amount: ing.amount.toString(),
                unit: ing.unit
              };
            }),
          instructions: candidate.recipe.steps,
          glassware: candidate.recipe.glass,
          glassRinse: twist.glassRinse || undefined,
          garnish: candidate.recipe.ingredients.find(ing => ing.role === "garnish")?.name ?? "",
          source: "twist",
          notes: `Twist: ${substitutionNotes}. Serve over ${candidate.recipe.ice}.`,
          substitutions: twist.substitutions,
          // New tag structure  
          strength: candidate.recipe.strength,
          base_spirit: candidate.recipe.base_spirit,
          flavor_palette: candidate.recipe.flavor_palette,
          complexity: candidate.recipe.complexity,
          low_calorie: candidate.recipe.low_calorie
        };

        console.log(`✅ Adding twist: ${twist.name}`);
        validatedTwists.push(cocktail);
      }
    }

    console.log(`🎯 STAGE 2 complete: ${validatedTwists.length} validated twists from ${aiResponse?.twists?.length || 0} AI candidates`);
    
    // Sort by confidence to prioritize best matches
    validatedTwists.sort((a, b) => {
      const avgConfidenceA = a.substitutions?.reduce((sum: number, sub: any) => sum + (sub.confidence || 0), 0) / (a.substitutions?.length || 1);
      const avgConfidenceB = b.substitutions?.reduce((sum: number, sub: any) => sum + (sub.confidence || 0), 0) / (b.substitutions?.length || 1);
      return avgConfidenceB - avgConfidenceA;
    });
    
    return validatedTwists;
  }

  /**
   * Generate AI-powered twists using the substitution-based approach
   * Returns cocktails with proper tags and substitution highlighting
   */
  async generateTwists(userIngredients: string[], candidates: Array<{recipe: Recipe, missing: string[]}>): Promise<any[]> {
    if (candidates.length === 0) {
      console.log("🎭 No twist candidates available");
      return [];
    }

    console.log(`🎭 GENERATING TWISTS WITH SUBSTITUTIONS 🎭`);
    console.log(`User ingredients: ${userIngredients.join(", ")}`);
    console.log(`Twist candidates: ${candidates.map(c => `${c.recipe.name} (missing: ${c.missing.join(', ')})`).join(', ')}`);

    // Use the existing substitution system
    const { openaiProposeSubs } = await import("./openai");
    const needs = candidates.map(c => ({ name: c.recipe.name, missing: c.missing }));
    
    try {
      const aiResponse = await openaiProposeSubs(userIngredients, needs);
      const validatedTwists = this.applyTwists(aiResponse, candidates, new Set(userIngredients), 0.7);
      
      console.log(`✅ Generated ${validatedTwists.length} twists with substitutions and tags`);
      return validatedTwists;
    } catch (error) {
      console.error("Error generating substitution-based twists:", error);
      return [];
    }
  }

  // Note: All substitution validation now handled by enhanced AI prompts
}

export const recipeLibrary = new RecipeLibrary();

// --- Additional exports for enhanced substitution system ---
import fs from "fs";
import path from "path";

// --- Types that mirror your library JSON ---
export type Role = "base"|"modifier"|"mixer"|"bitters"|"citrus"|"sweetener"|"garnish"|"other";
export interface SpecItem { name: string; amount: number|string; unit: string; role: Role; optional?: boolean }
export interface RecipeSpec { id: string; name: string; tags: string[]; glass: string; ice: string; ingredients: SpecItem[]; steps: string[] }

// Cache library on first load
let _recipes: RecipeSpec[] | null = null;
export function loadRecipes(): RecipeSpec[] {
  if (_recipes) return _recipes;
  const p = path.resolve(process.cwd(), "attached_assets/recipes_library_1755713242230.json");
  const rawData = JSON.parse(fs.readFileSync(p, "utf-8"));
  
  // Transform flat ingredient records into complete recipes
  const recipeMap = new Map<string, any>();
  
  for (const record of rawData) {
    const recipeId = record.id;
    
    if (!recipeMap.has(recipeId)) {
      recipeMap.set(recipeId, {
        id: recipeId,
        name: record.name,
        tags: record.tags ? record.tags.split(',').map((t: string) => t.trim()) : [],
        glass: record.glass || "rocks",
        ice: record.ice || "cubed ice",
        ingredients: [],
        steps: record.steps ? record.steps.split('|').map((s: string) => s.trim()) : []
      });
    }
    
    const recipe = recipeMap.get(recipeId);
    if (record.ingredient_name) {
      recipe.ingredients.push({
        name: record.ingredient_name,
        amount: parseFloat(record.ingredient_amount) || 0,
        unit: record.ingredient_unit || "",
        role: record.ingredient_role || "other",
        optional: record.ingredient_optional === "TRUE"
      });
    }
  }
  
  _recipes = Array.from(recipeMap.values());
  return _recipes!;
}

// Small helper to build UI shape your schema expects
export function toUICocktail(r: RecipeSpec, source: "exact"|"twist", notes = "") {
  // Helper function to fix character encoding
  const fixEncoding = (text: string): string => {
    if (!text) return text;
    return text
      .replace(/\uFFFD/g, '-')
      .replace(/'/g, "'")
      .replace(/'/g, "'")
      .replace(/"/g, '"')
      .replace(/"/g, '"')
      .replace(/…/g, '...')
      .replace(/–/g, '-')
      .replace(/—/g, '-')
      .replace(/â€™/g, "'")
      .replace(/â€œ/g, '"')
      .replace(/â€\u009d/g, '"')
      .replace(/Ã¢â‚¬â„¢/g, "'")
      .replace(/Ã¢â‚¬Å"/g, '"')
      .replace(/Ã¢â‚¬\u009d/g, '"')
      .replace(/Ã¨/g, 'è')
      .replace(/Ã©/g, 'é')
      .replace(/Ã¡/g, 'á')
      .replace(/Ã­/g, 'í')
      .replace(/Ã³/g, 'ó')
      .replace(/Ãº/g, 'ú')
      .replace(/Ã±/g, 'ñ')
      .replace(/Ã¤/g, 'ä')
      .replace(/Ã¶/g, 'ö')
      .replace(/Ã¼/g, 'ü')
      .replace(/Ã§/g, 'ç')
      .replace(/BÃ©nÃ©dictine/g, 'Bénédictine')
      .replace(/CrÃ¨me/g, 'Crème')
      .replace(/Ã\u0080/g, 'À')
      .replace(/Ã\u0081/g, 'Á')
      .replace(/Ã\u0082/g, 'Â')
      .replace(/Ã\u0083/g, 'Ã');
  };

  return {
    name: fixEncoding(r.name),
    ingredients: r.ingredients
      .filter(i => i.role !== "garnish") // Exclude garnish from ingredients list
      .map(i => ({ 
        ingredient: fixEncoding(i.name), 
        amount: String(i.amount), 
        unit: i.unit 
      })),
    instructions: r.steps.map(step => fixEncoding(step)),
    notes: fixEncoding(notes),
    glassware: fixEncoding(r.glass),
    garnish: fixEncoding(r.ingredients.find(i => i.role === "garnish")?.name ?? ""),
    tags: r.tags,
    source
  };
}

// 1) Exact matches (ignore garnish/optional) - SIMPLE STRING MATCHING ONLY
export function exactMatches(recipes: RecipeSpec[], inventory: Set<string>) {
  // Convert inventory to lowercase for case-insensitive matching
  const invLower = new Set(Array.from(inventory).map(i => i.toLowerCase()));
  console.log("🔍 exactMatches - inventory:", Array.from(invLower));

  const matches = recipes.filter(r => {
    const required = r.ingredients.filter(i => !(i.optional || i.role === "garnish"));
    const hasAll = required.every(i => {
      const has = invLower.has(i.name.toLowerCase());
      if (!has && (r.name === "Negroni" || r.name === "Campari Soda")) {
        console.log(`❌ ${r.name} missing: "${i.name}" - checking against inventory`);
      }
      return has;
    });
    
    if (hasAll && (r.name === "Negroni" || r.name === "Espresso Martini" || r.name === "Campari Soda")) {
      console.log(`✅ Found exact match: ${r.name}`);
    }
    
    return hasAll;
  });

  console.log(`📖 Found ${matches.length} exact matches: ${matches.map(r => r.name).join(', ')}`);
  return matches.map(r => toUICocktail(r, "exact"));
}

// 2) Candidates for AI subs: missing 1–2 required items - SIMPLE STRING MATCHING ONLY
export function twistCandidates(recipes: RecipeSpec[], inventory: Set<string>) {
  const invLower = new Set(Array.from(inventory).map(i => i.toLowerCase()));

  return recipes
    .map(r => {
      const missing = r.ingredients
        .filter(i => !(i.optional || i.role === "garnish"))
        .filter(i => !invLower.has(i.name.toLowerCase()))
        .map(i => i.name);
      return { recipe: r, missing };
    })
    .filter(x => x.missing.length > 0 && x.missing.length <= 2);
}

// 3) Apply AI substitutions (verify server-side)
export type TwistSub = { for: string; using: string; confidence: number; note?: string };
export type TwistResp = { twists: { name: string; substitutions: TwistSub[] }[] };

// Ingredient category validation
const ALCOHOLIC_INGREDIENTS = new Set([
  'vodka', 'gin', 'rum', 'whiskey', 'whisky', 'bourbon', 'scotch', 'irish whiskey', 'rye',
  'tequila', 'brandy', 'cognac', 'armagnac', 'calvados', 'applejack',
  'wine', 'red wine', 'white wine', 'rosé', 'champagne', 'prosecco', 'sparkling wine',
  'beer', 'lager', 'ale', 'stout', 'porter',
  'vermouth', 'dry vermouth', 'sweet vermouth', 'bianco vermouth',
  'aperitif', 'aperol', 'campari', 'cynar', 'suze',
  'liqueur', 'coffee liqueur', 'kahlúa', 'tia maria', 'baileys',
  'crème de cacao', 'crème de menthe', 'crème de cassis', 'crème de mûre',
  'triple sec', 'cointreau', 'grand marnier', 'curaçao',
  'amaretto', 'sambuca', 'ouzo', 'pastis', 'absinthe',
  'chartreuse', 'bénédictine', 'drambuie', 'st-germain', 'elderflower liqueur',
  'maraschino liqueur', 'cherry heering', 'cherry liqueur',
  'limoncello', 'frangelico', 'galliano', 'jägermeister'
]);

const FLAVOR_FAMILIES = {
  coffee: ['kahlúa', 'coffee liqueur', 'tia maria', 'coffee'],
  chocolate: ['crème de cacao', 'chocolate liqueur', 'chocolate syrup'],
  herbal_bitter: ['chartreuse', 'yellow chartreuse', 'green chartreuse', 'jägermeister', 'suze'],
  floral: ['st-germain', 'elderflower liqueur', 'rose syrup'],
  anise: ['sambuca', 'ouzo', 'pastis', 'absinthe'],
  cherry: ['maraschino liqueur', 'cherry heering', 'cherry liqueur', 'grenadine'],
  citrus: ['triple sec', 'cointreau', 'grand marnier', 'curaçao', 'limoncello'],
  bitter_aperitif: ['campari', 'aperol', 'cynar'],
  honey_herbal: ['drambuie', 'bénédictine', 'honey liqueur'],
  mint_herbs: ['mint leaves', 'spearmint', 'peppermint'],
  other_herbs: ['basil leaves', 'rosemary', 'thyme'],
  ginger_spice: ['ginger beer', 'ginger ale', 'ginger syrup'],
  sparkling_alcoholic: ['champagne', 'prosecco', 'sparkling wine', 'cava'],
  sparkling_non_alcoholic: ['sparkling water', 'club soda', 'tonic water'],
  beer: ['lager', 'ale', 'stout', 'porter']
};

function validateSubstitution(from: string, to: string): { valid: boolean; reason?: string } {
  const fromLower = from.toLowerCase();
  const toLower = to.toLowerCase();
  
  // Check if both are alcoholic or both non-alcoholic
  const fromAlcoholic = ALCOHOLIC_INGREDIENTS.has(fromLower) || Array.from(ALCOHOLIC_INGREDIENTS).some(ing => fromLower.includes(ing));
  const toAlcoholic = ALCOHOLIC_INGREDIENTS.has(toLower) || Array.from(ALCOHOLIC_INGREDIENTS).some(ing => toLower.includes(ing));
  
  if (fromAlcoholic !== toAlcoholic) {
    return { valid: false, reason: `Cannot substitute ${fromAlcoholic ? 'alcoholic' : 'non-alcoholic'} with ${toAlcoholic ? 'alcoholic' : 'non-alcoholic'}` };
  }
  
  // Check flavor family compatibility for liqueurs
  let fromFamily: string | null = null;
  let toFamily: string | null = null;
  
  for (const [family, ingredients] of Object.entries(FLAVOR_FAMILIES)) {
    if (ingredients.some(ing => fromLower.includes(ing))) {
      fromFamily = family;
    }
    if (ingredients.some(ing => toLower.includes(ing))) {
      toFamily = family;
    }
  }
  
  // If both ingredients belong to flavor families and they're different, reject
  if (fromFamily && toFamily && fromFamily !== toFamily) {
    return { valid: false, reason: `Cannot substitute ${fromFamily} (${from}) with ${toFamily} (${to})` };
  }
  
  // Specific forbidden substitutions based on user examples
  const forbiddenPairs = [
    // Alcoholic vs non-alcoholic
    ['lager', 'sparkling water'], ['sparkling water', 'lager'],
    ['champagne', 'sparkling water'], ['sparkling water', 'champagne'],
    ['wine', 'sparkling water'], ['sparkling water', 'wine'],
    ['beer', 'sparkling water'], ['sparkling water', 'beer'],
    
    // Coffee vs chocolate flavor clash
    ['kahlúa', 'crème de cacao'], ['crème de cacao', 'kahlúa'],
    ['coffee liqueur', 'chocolate'], ['chocolate', 'coffee liqueur'],
    
    // Floral vs herbal-bitter clash
    ['st-germain', 'chartreuse'], ['chartreuse', 'st-germain'],
    ['elderflower', 'suze'], ['suze', 'elderflower'],
    
    // Anise vs cherry clash
    ['sambuca', 'maraschino'], ['maraschino', 'sambuca'],
    ['ouzo', 'cherry'], ['cherry', 'ouzo'],
    
    // Color profile violations
    ['campari', 'suze'], ['suze', 'campari'], // red vs yellow
    ['red wine', 'white wine'], ['white wine', 'red wine'],
    
    // ABV mismatch (liqueurs vs syrups)
    ['drambuie', 'honey syrup'], ['honey syrup', 'drambuie'],
    ['bénédictine', 'simple syrup'], ['simple syrup', 'bénédictine'],
    
    // Major flavor profile violations
    ['lager', 'ginger beer'], ['ginger beer', 'lager'],
    ['mint', 'basil'], ['basil', 'mint'], // different herb families
    ['wine', 'beer'], ['beer', 'wine']
  ];
  
  for (const [forbidden1, forbidden2] of forbiddenPairs) {
    if (fromLower.includes(forbidden1) && toLower.includes(forbidden2)) {
      return { valid: false, reason: `Forbidden substitution: ${from} → ${to}` };
    }
  }
  
  return { valid: true };
}

export function applyTwists(
  ai: TwistResp,
  candidates: { recipe: RecipeSpec; missing: string[] }[],
  inventory: Set<string>,
  minConfidence = 0.7
) {
  const byName = new Map(candidates.map(c => [c.recipe.name, c]));
  const out: ReturnType<typeof toUICocktail>[] = [];

  console.log("🔍 Applying twists - candidates:", candidates.length);
  console.log("🔍 Applying twists - AI responses:", ai.twists?.length || 0);

  for (const t of ai.twists ?? []) {
    console.log(`🔍 Processing twist: ${t.name}, substitutions: ${t.substitutions?.length || 0}`);
    
    const c = byName.get(t.name);
    if (!c) {
      console.log(`❌ No candidate found for ${t.name}`);
      continue;
    }
    
    console.log(`✓ Found candidate for ${t.name}, missing: [${c.missing.join(', ')}]`);
    
    // Skip if no substitutions provided for recipes that need them
    if (c.missing.length > 0 && (!t.substitutions || t.substitutions.length === 0)) {
      console.log(`❌ No substitutions provided for ${t.name} (needs ${c.missing.length})`);
      continue;
    }
    
    if ((t.substitutions?.length || 0) !== c.missing.length) {
      console.log(`❌ Substitution count mismatch for ${t.name}: got ${t.substitutions?.length || 0}, need ${c.missing.length}`);
      continue; // must fully cover
    }

    let ok = true;
    const notes: string[] = [];
    for (const s of t.substitutions) {
      console.log(`🔍 Checking substitution: ${s.for} → ${s.using} (${s.confidence})`);
      
      if (!c.missing.includes(s.for)) { 
        console.log(`❌ ${s.for} not in missing list: [${c.missing.join(', ')}]`);
        ok = false; 
        break; 
      }
      if (!inventory.has(s.using)) { 
        console.log(`❌ User doesn't have substitution ingredient: ${s.using}`);
        console.log(`❌ Available inventory: ${Array.from(inventory).join(', ')}`);
        ok = false; 
        break; 
      }
      if (typeof s.confidence !== "number" || s.confidence < minConfidence) { 
        console.log(`❌ Confidence too low: ${s.confidence} < ${minConfidence}`);
        ok = false; 
        break; 
      }
      
      // NEW: Validate substitution logic
      const validation = validateSubstitution(s.for, s.using);
      if (!validation.valid) {
        console.log(`❌ Invalid substitution: ${validation.reason}`);
        ok = false;
        break;
      }
      
      notes.push(`${s.for} → ${s.using} (${s.confidence})${s.note ? ` – ${s.note}` : ""}`);
    }
    if (!ok) {
      console.log(`❌ Validation failed for ${t.name}`);
      continue;
    }

    console.log(`✅ Adding twist: ${t.name}`);
    out.push(toUICocktail(c.recipe, "twist", notes.join("; ")));
  }

  console.log(`🎯 Final result: ${out.length} validated twists`);
  // sort nicely
  out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}