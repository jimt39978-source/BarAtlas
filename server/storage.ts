import { type Ingredient, type InsertIngredient, type BarInventory, type InsertBarInventory } from "@shared/schema";
import { randomUUID } from "crypto";

export interface IStorage {
  // Ingredient methods
  getIngredients(): Promise<Ingredient[]>;
  createIngredient(ingredient: InsertIngredient): Promise<Ingredient>;
  
  // Bar inventory methods
  getBarInventory(sessionId: string): Promise<BarInventory | undefined>;
  updateBarInventory(sessionId: string, ingredients: string[]): Promise<BarInventory>;
}

export class MemStorage implements IStorage {
  private ingredients: Map<string, Ingredient>;
  private barInventories: Map<string, BarInventory>;

  constructor() {
    this.ingredients = new Map();
    this.barInventories = new Map();
    
    // Pre-populate with common cocktail ingredients
    this.seedIngredients();
  }

  private async seedIngredients() {
    const commonIngredients = [
      { name: "Vodka", category: "Spirit" },
      { name: "Gin", category: "Spirit" },
      { name: "Rum", category: "Spirit" },
      { name: "Whiskey", category: "Spirit" },
      { name: "Tequila", category: "Spirit" },
      { name: "Lime juice", category: "Citrus" },
      { name: "Lemon juice", category: "Citrus" },
      { name: "Simple syrup", category: "Sweetener" },
      { name: "Triple sec", category: "Liqueur" },
      { name: "Angostura bitters", category: "Bitters" },
      { name: "Club soda", category: "Mixer" },
      { name: "Tonic water", category: "Mixer" },
      { name: "Cranberry juice", category: "Mixer" },
      { name: "Orange juice", category: "Mixer" },
      { name: "Grenadine", category: "Sweetener" },
    ];

    for (const ingredient of commonIngredients) {
      await this.createIngredient(ingredient);
    }
  }

  async getIngredients(): Promise<Ingredient[]> {
    return Array.from(this.ingredients.values());
  }

  async createIngredient(insertIngredient: InsertIngredient): Promise<Ingredient> {
    const id = randomUUID();
    const ingredient: Ingredient = { ...insertIngredient, id };
    this.ingredients.set(id, ingredient);
    return ingredient;
  }

  async getBarInventory(sessionId: string): Promise<BarInventory | undefined> {
    return this.barInventories.get(sessionId);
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
