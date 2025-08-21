import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { insertIngredientSchema, insertSavedBarSchema, type CocktailCategories } from "@shared/schema";
import { generateTwists } from "./openai";
import { recipeLibrary } from "./recipeLibrary";
import { z } from "zod";
import { loadRecipes, exactMatches, twistCandidates, applyTwists } from "./recipeLibrary";
import { openaiProposeSubs } from "./openai";
import { parseBarHandler } from "./vision";
import { VISION_AUTO_SELECT_CONFIDENCE } from "./config";
import { normalizeInventory } from "./canonicalize";
import { openaiClassifyUnknowns } from "./openai"; // we'll use this in step 5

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

  // Get vision configuration
  app.get("/api/vision/config", (req, res) => {
    res.json({ autoSelectConfidence: VISION_AUTO_SELECT_CONFIDENCE });
  });

  // Parse bar photos to detect ingredients
  app.post("/api/vision/parse-bar", ...parseBarHandler);

  // DEBUG: Check what ingredients a sessionId has
  app.get("/api/debug/ingredients/:sessionId", async (req, res) => {
    const { sessionId } = req.params;
    const savedBars = await storage.getSavedBars();
    const savedBar = savedBars.find(bar => bar.id === sessionId);
    
    if (savedBar) {
      return res.json({ 
        type: "saved_bar", 
        name: savedBar.name, 
        ingredients: savedBar.ingredients 
      });
    } else {
      const session = await storage.getBarInventory(sessionId);
      return res.json({ 
        type: "session", 
        name: session?.id || 'unknown',
        ingredients: session?.ingredients || [] 
      });
    }
  });

  // Generate cocktails based on bar inventory
  app.post("/api/cocktails/generate/:sessionId", async (req, res) => {
    try {
      const { sessionId } = req.params;
      const { ingredients } = req.body;
      
      // Use ingredients from request body if provided, otherwise get from session
      let sessionIngredients: string[];
      if (ingredients && Array.isArray(ingredients)) {
        sessionIngredients = ingredients;
      } else {
        // Try to get from saved bars first, then fall back to session inventory
        const savedBars = await storage.getSavedBars();
        const savedBar = savedBars.find(bar => bar.id === sessionId);
        
        if (savedBar) {
          console.log("🔍 Using saved bar:", savedBar.name, "with", savedBar.ingredients.length, "ingredients");
          sessionIngredients = savedBar.ingredients;
        } else {
          // Fall back to session-based inventory
          const session = await storage.getBarInventory(sessionId);
          console.log("🔍 Retrieved session:", session ? `${session.id || 'unknown'} with ${session.ingredients.length} ingredients` : "NULL");
          if (!session || session.ingredients.length === 0) {
            return res.status(400).json({ message: "No ingredients found in bar inventory" });
          }
          sessionIngredients = session.ingredients;
        }
        console.log("🔍 Final ingredients:", sessionIngredients.slice(0, 10), `...and ${Math.max(0, sessionIngredients.length - 10)} more`);
      }

      console.log("🔍 Starting cocktail generation...");
      
      // Use literal inventory names for exact matching (no canonical normalization)
      console.log("🔍 Original inventory:", sessionIngredients);

      // 1) EXACT MATCHES (NO AI CALLS - purely deterministic string matching)
      const ready = recipeLibrary.findExactMatches(sessionIngredients);
      console.log(`📖 Found ${ready.length} exact matches:`, ready.map(r => r.name).join(", "));
      console.log(`📖 Found ${ready.length} exact matches`);

      // 2) AI FALLBACK + TWIST CANDIDATES (with ingredient normalization for unknown ingredients)
      let inventory = new Set(sessionIngredients.map(ing => ing.toLowerCase()));
      
      try {
        // Get recipe vocabulary for AI normalization
        const allowedNames = recipeLibrary.getAllIngredients().map(s => s.toLowerCase());
        console.log("🔍 AI Fallback - Recipe vocabulary has", allowedNames.length, "ingredients");

        // Find any inventory items that don't directly appear in allowedNames
        const inventoryArray = Array.from(inventory);
        const unknownLabels = inventoryArray.filter(n => !allowedNames.includes(n));
        console.log("🔍 AI Fallback - Unknown labels found:", unknownLabels.length, unknownLabels);

        if (unknownLabels.length) {
          console.log("🔎 Classifying unknown labels via AI:", unknownLabels);
          const { additions } = await openaiClassifyUnknowns(allowedNames, unknownLabels);
          console.log("🔍 AI Fallback - AI returned additions:", additions?.length || 0);

          // Add confident mappings into inventory as canonical tokens
          for (const a of additions || []) {
            const mapped = (a.mapped_to || "").toLowerCase().trim();
            const conf = typeof a.confidence === "number" ? a.confidence : 0;

            console.log(`🔍 AI Fallback - Processing: "${a.label}" -> "${mapped}" (conf ${conf})`);
            
            if (mapped && conf >= 0.8) {
              inventory.add(mapped);
              console.log(`✅ Promoted "${a.label}" -> "${mapped}" (conf ${conf})`);
            } else {
              console.log(`❌ Rejected "${a.label}" -> "${mapped}" (conf ${conf} < 0.8)`);
            }
          }
        } else {
          console.log("🔍 AI Fallback - No unknown ingredients found, skipping AI classification");
        }
      } catch (err) {
        console.warn("AI classification fallback skipped due to error:", err);
      }

      // Find twist candidates using the expanded inventory
      const inventoryNames = Array.from(inventory);
      console.log(`🍹 Final inventory for recipe matching (${inventoryNames.length} items):`, inventoryNames);
      
      // Debug: Check South Slope specifically
      console.log('🔍 Checking for South Slope in candidates...');
      
      const candidates = recipeLibrary.findTwistCandidates(inventoryNames);
      
      // Debug: Check if South Slope is in candidates
      const southSlopeCandidate = candidates.find(c => c.recipe.name === 'South Slope');
      if (southSlopeCandidate) {
        console.log(`✅ South Slope found in candidates, missing: [${southSlopeCandidate.missing.join(', ')}]`);
      } else {
        console.log('❌ South Slope NOT in candidates');
        // Log first few candidate names for context
        const candidateNames = candidates.slice(0, 10).map(c => c.recipe.name);
        console.log(`📋 Sample candidates: [${candidateNames.join(', ')}]`);
      }

      // If no candidates, return early
      if (!candidates.length) {
        const result: CocktailCategories = {
          exactMatches: ready,
          twists: []
        };
        return res.json(result);
      }

      // 3) Ask AI for substitutions for the missing items only
      const needs = candidates.map(c => ({ name: c.recipe.name, missing: c.missing }));
      console.log("📝 Twist candidates:", candidates.length, "recipes");
      let twists: any[] = [];
      
      if (candidates.length > 0) {
        try {
          console.log("🤖 Calling AI for substitutions...");
          const inventoryArray = Array.from(inventory);
          console.log("📦 Passing inventory to AI:", inventoryArray);
          console.log("📝 Recipes needing substitutions:", needs);
          const ai = await openaiProposeSubs(inventoryArray, needs);
          // 4) Verify subs server-side and build twist cards
          twists = recipeLibrary.applyTwists(ai, candidates, inventory, /*minConfidence=*/0.5);
          console.log(`🎭 Generated ${twists.length} validated twists`);
        } catch (e) {
          console.warn("AI substitutions failed; continuing with exact only:", e);
        }
      }

      // 5) Return both categories
      const result: CocktailCategories = {
        exactMatches: ready,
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
