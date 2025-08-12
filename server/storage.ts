import { type Ingredient, type InsertIngredient, type BarInventory, type InsertBarInventory } from "@shared/schema";
import { randomUUID } from "crypto";
import { readFileSync } from "fs";
import { join } from "path";

export interface IStorage {
  // Ingredient methods
  getIngredients(): Promise<Ingredient[]>;
  getIngredientsByType(): Promise<Record<string, Record<string, Ingredient[]>>>;
  createIngredient(ingredient: InsertIngredient): Promise<Ingredient>;
  
  // Bar inventory methods
  getBarInventory(sessionId: string): Promise<BarInventory | undefined>;
  updateBarInventory(sessionId: string, ingredients: string[]): Promise<BarInventory>;
}

export class MemStorage implements IStorage {
  private ingredients: Map<string, Ingredient>;
  private barInventories: Map<string, BarInventory>;
  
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
    
    // Pre-populate with common cocktail ingredients
    this.seedIngredients();
  }

  private async seedIngredients() {
    try {
      const csvPath = join(process.cwd(), "attached_assets", "bar_inventory_catalog_1754940249400.csv");
      const csvContent = readFileSync(csvPath, "utf-8");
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
}

export const storage = new MemStorage();
