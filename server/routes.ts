import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertIngredientSchema, insertSavedBarSchema, type CocktailCategories } from "@shared/schema";
import { generateTwists } from "./openai";
import { recipeLibrary } from "./recipeLibrary";
import { z } from "zod";
import { openaiProposeSubs } from "./openai";
import { parseBarHandler } from "./vision";
import { VISION_AUTO_SELECT_CONFIDENCE } from "./config";
import { normalizeInventory } from "./canonicalize";
import { openaiClassifyUnknowns } from "./openai";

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

  // Get all saved bars
  app.get("/api/saved-bars", async (req, res) => {
    try {
      const savedBars = await storage.getSavedBars();
      res.json(savedBars);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch saved bars" });
    }
  });

  // Get saved bar by name
  app.get("/api/saved-bars/:name", async (req, res) => {
    try {
      const { name } = req.params;
      const savedBar = await storage.getSavedBarByName(name);
      if (!savedBar) {
        return res.status(404).json({ message: "Saved bar not found" });
      }
      res.json(savedBar);
    } catch (error) {
      res.status(500).json({ message: "Failed to fetch saved bar" });
    }
  });

  // Save current bar inventory with a name
  app.post("/api/saved-bars", async (req, res) => {
    try {
      const validatedData = insertSavedBarSchema.parse(req.body);
      
      // Validate name length (minimum 5 characters)
      if (validatedData.name.length < 5) {
        return res.status(400).json({ message: "Bar name must be at least 5 characters long" });
      }

      const savedBar = await storage.createSavedBar(validatedData);
      res.json(savedBar);
    } catch (error) {
      if (error instanceof z.ZodError) {
        res.status(400).json({ message: "Invalid saved bar data", errors: error.errors });
      } else if (error instanceof Error && error.message.includes("already exists")) {
        res.status(409).json({ message: error.message });
      } else {
        res.status(500).json({ message: "Failed to save bar" });
      }
    }
  });

  // Generate cocktails based on bar inventory
  app.post("/api/cocktails/generate/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const inventory = await storage.getBarInventory(sessionId);
      
      if (!inventory || inventory.ingredients.length === 0) {
        return res.json({ exactMatches: [], twists: [] });
      }

      console.log(`🍸 Generating cocktails for session ${sessionId}`);
      console.log(`📋 Inventory: ${inventory.ingredients.join(', ')}`);

      // Get exact matches from recipe library
      const matches = recipeLibrary.findExactMatches(inventory.ingredients);
      console.log(`✅ Found ${matches.length} exact matches`);

      // Generate AI twists using class-based approach for proper substitutions and tags
      const twistCandidates = recipeLibrary.findTwistCandidates(inventory.ingredients);
      console.log(`🔍 Found ${twistCandidates.length} twist candidates`);
      
      let twists: any[] = [];
      if (twistCandidates.length > 0) {
        const aiTwists = await recipeLibrary.generateTwists(inventory.ingredients, twistCandidates);
        twists = aiTwists;
        console.log(`🎭 Generated ${twists.length} creative twists with substitutions and tags`);
      } else {
        console.log(`🎭 No twist candidates found, skipping AI twists`);
        // No fallback - if there are no candidates, there should be no twists
        twists = [];
      }

      const result: CocktailCategories = {
        exactMatches: matches,
        twists: twists
      };

      res.json(result);
    } catch (error) {
      console.error("Error generating cocktails:", error);
      res.status(500).json({ message: "Failed to generate cocktails" });
    }
  });

  // Vision API endpoints
  app.get("/api/vision/config", (req, res) => {
    res.json({ autoSelectConfidence: VISION_AUTO_SELECT_CONFIDENCE });
  });

  app.post("/api/vision/recognize", parseBarHandler);

  // Get substitute index statistics
  app.get("/api/substitute-index/stats", async (req, res) => {
    try {
      const { substituteIndexManager } = await import("./substituteIndex");
      const stats = substituteIndexManager.getStats();
      res.json(stats);
    } catch (error) {
      res.status(500).json({ message: "Failed to get substitute index stats" });
    }
  });

  return createServer(app);
}