import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertIngredientSchema, type CocktailCategories } from "@shared/schema";
import { generateTwists } from "./openai";
import { recipeLibrary } from "./recipeLibrary";
import { z } from "zod";

export async function registerRoutes(app: Express): Promise<Server> {
  // Get all ingredients
  app.get("/api/ingredients", async (req, res) => {
    try {
      const ingredients = await storage.getIngredients();
      res.json(ingredients);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch ingredients" });
    }
  });

  // Get ingredients grouped by type and subtype
  app.get("/api/ingredients/grouped", async (req, res) => {
    try {
      const grouped = await storage.getIngredientsByType();
      res.json(grouped);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch grouped ingredients" });
    }
  });

  // Create new ingredient
  app.post("/api/ingredients", async (req, res) => {
    try {
      const validatedData = insertIngredientSchema.parse(req.body);
      const ingredient = await storage.createIngredient(validatedData);
      res.json(ingredient);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid ingredient data", errors: error.errors });
      } else {
        res.status(500).json({ message: "Failed to create ingredient" });
      }
    }
  });

  // Get bar inventory for session
  app.get("/api/bar-inventory/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const inventory = await storage.getBarInventory(sessionId);
      res.json(inventory || { sessionId, ingredients: [] });
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch bar inventory" });
    }
  });

  // Update bar inventory for session
  app.put("/api/bar-inventory/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { ingredients } = req.body;
      
      if (!Array.isArray(ingredients)) {
        return res.status(400).json({ message: "Ingredients must be an array" });
      }

      const inventory = await storage.updateBarInventory(sessionId, ingredients);
      res.json(inventory);
    } catch (error) {
      res.status(500).json({ message: "Failed to update bar inventory" });
    }
  });

  // Generate cocktails based on bar inventory
  app.post("/api/cocktails/generate/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const inventory = await storage.getBarInventory(sessionId);
      
      if (!inventory || inventory.ingredients.length === 0) {
        return res.status(400).json({ message: "No ingredients found in bar inventory" });
      }

      console.log("🔍 Starting cocktail generation...");
      
      // 1. Find exact matches from recipe library
      const exactMatches = recipeLibrary.findExactMatches(inventory.ingredients);
      console.log(`📖 Found ${exactMatches.length} exact matches`);

      // 2. Generate creative twists with AI
      const twists = await generateTwists(inventory.ingredients, exactMatches);
      console.log(`🎭 Generated ${twists.length} twists`);

      const result: CocktailCategories = {
        exactMatches,
        twists
      };

      res.json(result);
    } catch (error) {
      console.error("Error generating cocktails:", error);
      res.status(500).json({ 
        message: "Failed to generate cocktails",
        error: error instanceof Error ? error.message : "Unknown error"
      });
    }
  });

  const httpServer = createServer(app);
  return httpServer;
}
