import { sql } from "drizzle-orm";
import { pgTable, text, varchar, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const ingredients = pgTable("ingredients", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  type: text("type").notNull(), // Spirits, Liqueurs, Bar Pantry
  subType: text("sub_type").notNull(), // Gin, Vodka, etc.
});

export const barInventory = pgTable("bar_inventory", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  sessionId: text("session_id").notNull(),
  ingredients: jsonb("ingredients").$type<string[]>().notNull().default([]),
});

export const insertIngredientSchema = createInsertSchema(ingredients).omit({
  id: true,
});

export const insertBarInventorySchema = createInsertSchema(barInventory).omit({
  id: true,
});

export type InsertIngredient = z.infer<typeof insertIngredientSchema>;
export type Ingredient = typeof ingredients.$inferSelect;
export type InsertBarInventory = z.infer<typeof insertBarInventorySchema>;
export type BarInventory = typeof barInventory.$inferSelect;

// Cocktail schemas for OpenAI responses
export const cocktailSchema = z.object({
  name: z.string(),
  ingredients: z.array(z.object({
    ingredient: z.string(),
    amount: z.string(),
    unit: z.string().optional()
  })),
  instructions: z.array(z.string()),
  notes: z.string().optional(),
  glassware: z.string().optional(),
  garnish: z.string().optional()
});

export const cocktailCategoriesSchema = z.object({
  readyToPour: z.array(cocktailSchema),
  twistIt: z.array(cocktailSchema),
  almostThere: z.array(cocktailSchema)
});

export type Cocktail = z.infer<typeof cocktailSchema>;
export type CocktailCategories = z.infer<typeof cocktailCategoriesSchema>;
