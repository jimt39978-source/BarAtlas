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

export const savedBars = pgTable("saved_bars", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  ingredients: jsonb("ingredients").$type<string[]>().notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const insertIngredientSchema = createInsertSchema(ingredients).omit({
  id: true,
});

export const insertBarInventorySchema = createInsertSchema(barInventory).omit({
  id: true,
});

export const insertSavedBarSchema = createInsertSchema(savedBars).omit({
  id: true,
  createdAt: true,
});

export type InsertIngredient = z.infer<typeof insertIngredientSchema>;
export type Ingredient = typeof ingredients.$inferSelect;
export type InsertBarInventory = z.infer<typeof insertBarInventorySchema>;
export type BarInventory = typeof barInventory.$inferSelect;
export type InsertSavedBar = z.infer<typeof insertSavedBarSchema>;
export type SavedBar = typeof savedBars.$inferSelect;

// Recipe library schemas
export const recipeIngredientSchema = z.object({
  name: z.string(),
  amount: z.number(),
  unit: z.string(),
  role: z.string(),
  optional: z.boolean().optional()
});

export const recipeSchema = z.object({
  id: z.string(),
  name: z.string(),
  glass: z.string(),
  ice: z.string(),
  ingredients: z.array(recipeIngredientSchema),
  steps: z.array(z.string()),
  // New tag structure
  strength: z.string(),
  base_spirit: z.string(),
  flavor_palette: z.string(),
  complexity: z.string(),
  low_calorie: z.string()
});

// Display cocktail schema (unified format for UI)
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
  // New tag structure for UI display
  strength: z.string().optional(),
  base_spirit: z.string().optional(),
  flavor_palette: z.string().optional(),
  complexity: z.string().optional(),
  low_calorie: z.string().optional(),
  glassRinse: z.string().optional(),
  garnish: z.string().optional(),
  tags: z.array(z.string()).optional(),
  source: z.enum(["exact", "twist"]) // Track if it's from recipe library or AI
});

export const cocktailCategoriesSchema = z.object({
  exactMatches: z.array(cocktailSchema),
  twists: z.array(cocktailSchema)
});

export type RecipeIngredient = z.infer<typeof recipeIngredientSchema>;
export type Recipe = z.infer<typeof recipeSchema>;
export type Cocktail = z.infer<typeof cocktailSchema>;
export type CocktailCategories = z.infer<typeof cocktailCategoriesSchema>;

// Substitution validation schemas
export const substitutionZ = z.object({
  for: z.string(),
  using: z.string(),
  confidence: z.number().min(0).max(1),
  note: z.string().optional()
});

export const twistRespSchema = z.object({
  twists: z.array(z.object({
    name: z.string(),
    substitutions: z.array(substitutionZ)
  }))
});

export type TwistResp = z.infer<typeof twistRespSchema>;

// Vision detection schemas
export const detectedItemZ = z.object({
  name: z.string(),
  confidence: z.number().min(0).max(1),
  brand_hint: z.string().optional(),
  source_image: z.number().int().min(0).max(1).optional()
});

export const uncertainItemZ = z.object({
  label_text: z.string(),
  candidates: z.array(z.object({
    name: z.string(),
    confidence: z.number().min(0).max(1)
  })),
  source_image: z.number().int().min(0).max(1).optional()
});

export const visionResponseZ = z.object({
  detected: z.array(detectedItemZ),
  uncertain: z.array(uncertainItemZ),
  unrecognized_labels: z.array(z.string())
});

export type VisionResponse = z.infer<typeof visionResponseZ>;
