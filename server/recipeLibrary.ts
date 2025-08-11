import { readFileSync } from "fs";
import { join } from "path";
import { type Recipe, type Cocktail, recipeSchema } from "@shared/schema";

class RecipeLibrary {
  private recipes: Recipe[] = [];

  constructor() {
    this.loadRecipes();
  }

  private loadRecipes() {
    try {
      const recipePath = join(process.cwd(), "attached_assets", "recipes_library_1754955839775.json");
      const recipeData = JSON.parse(readFileSync(recipePath, "utf-8"));
      
      // Validate and store recipes
      this.recipes = recipeData.map((recipe: any) => recipeSchema.parse(recipe));
      console.log(`✅ Loaded ${this.recipes.length} recipes from library`);
    } catch (error) {
      console.error("Failed to load recipe library:", error);
      this.recipes = [];
    }
  }

  /**
   * Find exact matches where user has all required ingredients
   * (optional ingredients like garnishes are ignored for matching)
   */
  findExactMatches(userIngredients: string[]): Cocktail[] {
    const userIngredientSet = new Set(userIngredients.map(ing => ing.toLowerCase()));
    const exactMatches: Cocktail[] = [];

    for (const recipe of this.recipes) {
      const requiredIngredients = recipe.ingredients
        .filter(ing => !ing.optional)
        .map(ing => ing.name.toLowerCase());

      // Check if user has all required ingredients
      const hasAllRequired = requiredIngredients.every(required => 
        userIngredientSet.has(required)
      );

      if (hasAllRequired) {
        // Convert recipe to cocktail format for UI
        const cocktail: Cocktail = {
          name: recipe.name,
          ingredients: recipe.ingredients.map(ing => ({
            ingredient: ing.name,
            amount: ing.amount.toString(),
            unit: ing.unit
          })),
          instructions: recipe.steps,
          glassware: recipe.glass,
          tags: recipe.tags,
          source: "exact",
          notes: `Ice: ${recipe.ice}. ${recipe.tags.join(", ")}`
        };

        // Add garnish info if present
        const garnish = recipe.ingredients.find(ing => ing.role === "garnish");
        if (garnish) {
          cocktail.garnish = `${garnish.name}${garnish.optional ? " (optional)" : ""}`;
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
}

export const recipeLibrary = new RecipeLibrary();