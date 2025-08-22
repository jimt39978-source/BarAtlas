import { type Ingredient, type InsertIngredient, type BarInventory, type InsertBarInventory, type SavedBar, type InsertSavedBar } from "@shared/schema";
import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";
import { db } from "./db";
import { ingredients, barInventory, savedBars } from "@shared/schema";
import { eq } from "drizzle-orm";

export interface IStorage {
  // Ingredient methods
  getIngredients(): Promise<Ingredient[]>;
  getIngredientsByType(): Promise<Record<string, Record<string, Ingredient[]>>>;
  createIngredient(ingredient: InsertIngredient): Promise<Ingredient>;
  
  // Bar inventory methods
  getBarInventory(sessionId: string): Promise<BarInventory | undefined>;
  updateBarInventory(sessionId: string, ingredients: string[]): Promise<BarInventory>;
  
  // Saved bar methods
  getSavedBars(): Promise<SavedBar[]>;
  getSavedBarByName(name: string): Promise<SavedBar | undefined>;
  createSavedBar(savedBar: InsertSavedBar): Promise<SavedBar>;
}

export class MemStorage implements IStorage {
  private ingredients: Map<string, Ingredient>;
  private barInventories: Map<string, BarInventory>;
  private savedBars: Map<string, SavedBar>;
  
  // Default pantry items that every session starts with
  private readonly defaultPantryItems = [
    "Club Soda",
    "Tonic Water", 
    "Cola",
    "Orange Juice",
    "Simple Syrup",
    "Honey Syrup",
    "Agave Syrup",
    "White Sugar",
    "Sea Salt",
    "Ice Cubes",
    "Cold Brew Coffee"
  ];

  constructor() {
    this.ingredients = new Map();
    this.barInventories = new Map();
    this.savedBars = new Map();
    
    // Pre-populate with common cocktail ingredients
    this.seedIngredients();
  }

  private async seedIngredients() {
    try {
      const csvPath = join(process.cwd(), "attached_assets", "bar_inventory_catalog_1755722042713.csv");
      let csvContent = readFileSync(csvPath, "utf-8");
      
      // Apply the same comprehensive encoding fixes to CSV content
      csvContent = csvContent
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
      
      console.log("🔧 Applied text encoding fixes to ingredients CSV");
      const lines = csvContent.split("\n").slice(1); // Skip header
      
      for (const line of lines) {
        if (line.trim()) {
          const [type, subType, name] = line.split(",");
          if (type && subType && name) {
            await this.createIngredient({
              name: name.trim(),
              type: type.trim(),
              subType: subType.trim(),
            });
          }
        }
      }
    } catch (error) {
      console.error("Failed to load CSV data, using fallback ingredients:", error);
      // Fallback to basic ingredients if CSV fails
      const basicIngredients = [
        { name: "Vodka", type: "Spirits", subType: "Vodka" },
        { name: "Gin", type: "Spirits", subType: "Gin" },
        { name: "Simple Syrup", type: "Bar Pantry", subType: "Syrups / Sweeteners" },
        { name: "Club Soda", type: "Bar Pantry", subType: "Mixers" },
      ];
      
      for (const ingredient of basicIngredients) {
        await this.createIngredient(ingredient);
      }
    }
  }

  async getIngredients(): Promise<Ingredient[]> {
    return Array.from(this.ingredients.values());
  }

  async getIngredientsByType(): Promise<Record<string, Record<string, Ingredient[]>>> {
    const ingredients = Array.from(this.ingredients.values());
    const grouped: Record<string, Record<string, Ingredient[]>> = {};
    
    for (const ingredient of ingredients) {
      if (!grouped[ingredient.type]) {
        grouped[ingredient.type] = {};
      }
      if (!grouped[ingredient.type][ingredient.subType]) {
        grouped[ingredient.type][ingredient.subType] = [];
      }
      grouped[ingredient.type][ingredient.subType].push(ingredient);
    }
    
    return grouped;
  }

  async createIngredient(insertIngredient: InsertIngredient): Promise<Ingredient> {
    const id = randomUUID();
    const ingredient: Ingredient = { ...insertIngredient, id };
    this.ingredients.set(id, ingredient);
    return ingredient;
  }

  async getBarInventory(sessionId: string): Promise<BarInventory | undefined> {
    const existing = this.barInventories.get(sessionId);
    if (existing) {
      return existing;
    }
    
    // Return a new session with default pantry items pre-selected
    const newInventory: BarInventory = {
      id: randomUUID(),
      sessionId,
      ingredients: [...this.defaultPantryItems],
    };
    this.barInventories.set(sessionId, newInventory);
    return newInventory;
  }

  async updateBarInventory(sessionId: string, ingredients: string[]): Promise<BarInventory> {
    const existing = this.barInventories.get(sessionId);
    const barInventory: BarInventory = {
      id: existing?.id || randomUUID(),
      sessionId,
      ingredients,
    };
    this.barInventories.set(sessionId, barInventory);
    return barInventory;
  }

  async getSavedBars(): Promise<SavedBar[]> {
    return Array.from(this.savedBars.values()).sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  async getSavedBarByName(name: string): Promise<SavedBar | undefined> {
    return Array.from(this.savedBars.values()).find(bar => bar.name === name);
  }

  async createSavedBar(insertSavedBar: InsertSavedBar): Promise<SavedBar> {
    // Check if name already exists
    const existing = await this.getSavedBarByName(insertSavedBar.name);
    if (existing) {
      throw new Error(`A bar with the name "${insertSavedBar.name}" already exists`);
    }

    const id = randomUUID();
    const savedBar: SavedBar = {
      id,
      name: insertSavedBar.name,
      ingredients: [...insertSavedBar.ingredients] as string[],
      createdAt: new Date().toISOString(),
    };
    this.savedBars.set(id, savedBar);
    return savedBar;
  }
}

export class DatabaseStorage implements IStorage {
  private memStorage: MemStorage;

  constructor() {
    // Use MemStorage for ingredients and bar inventories (existing functionality)
    // Use database only for saved bars (persistent data)
    this.memStorage = new MemStorage();
  }

  // Delegate ingredient methods to MemStorage
  async getIngredients(): Promise<Ingredient[]> {
    return this.memStorage.getIngredients();
  }

  async getIngredientsByType(): Promise<Record<string, Record<string, Ingredient[]>>> {
    return this.memStorage.getIngredientsByType();
  }

  async createIngredient(ingredient: InsertIngredient): Promise<Ingredient> {
    return this.memStorage.createIngredient(ingredient);
  }

  // Delegate bar inventory methods to MemStorage
  async getBarInventory(sessionId: string): Promise<BarInventory | undefined> {
    return this.memStorage.getBarInventory(sessionId);
  }

  async updateBarInventory(sessionId: string, ingredients: string[]): Promise<BarInventory> {
    return this.memStorage.updateBarInventory(sessionId, ingredients);
  }

  // Use database for saved bars (persistent)
  async getSavedBars(): Promise<SavedBar[]> {
    try {
      const bars = await db.select().from(savedBars).orderBy(savedBars.createdAt);
      return bars.reverse(); // Most recent first
    } catch (error) {
      console.error("Database error in getSavedBars:", error);
      return [];
    }
  }

  async getSavedBarByName(name: string): Promise<SavedBar | undefined> {
    try {
      const [bar] = await db.select().from(savedBars).where(eq(savedBars.name, name));
      return bar || undefined;
    } catch (error) {
      console.error("Database error in getSavedBarByName:", error);
      return undefined;
    }
  }

  async createSavedBar(insertSavedBar: InsertSavedBar): Promise<SavedBar> {
    try {
      // Check if name already exists
      const existing = await this.getSavedBarByName(insertSavedBar.name);
      if (existing) {
        throw new Error(`A bar with the name "${insertSavedBar.name}" already exists`);
      }

      const [savedBar] = await db
        .insert(savedBars)
        .values({
          name: insertSavedBar.name,
          ingredients: insertSavedBar.ingredients,
        })
        .returning();

      return savedBar;
    } catch (error) {
      if (error instanceof Error && error.message.includes("already exists")) {
        throw error;
      }
      console.error("Database error in createSavedBar:", error);
      throw new Error("Failed to save bar to database");
    }
  }
}

export const storage = new DatabaseStorage();
