import OpenAI from "openai";
import { cocktailCategoriesSchema, type CocktailCategories } from "@shared/schema";

// the newest OpenAI model is "gpt-4o" which was released May 13, 2024. do not change this unless explicitly requested by the user
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export async function generateCocktails(ingredients: string[]): Promise<CocktailCategories> {
  console.log("🍸 INGREDIENT LIST START 🍸");
  console.log("Ingredients being sent to OpenAI:");
  ingredients.forEach((ingredient, index) => {
    console.log(`${index + 1}. ${ingredient}`);
  });
  console.log(`Total ingredient count: ${ingredients.length}`);
  console.log("🍸 INGREDIENT LIST END 🍸");

  const systemMessage = `You are a precise, friendly cocktail expert. You must return only valid JSON matching the provided schema. Create cocktails that a home bartender can actually make with their current inventory. Prefer well-known specs and classic ratios; when improvising, be sensible. If alcohol, sugar, citrus, egg, or allergens appear, include safety notes. Never invent unavailable ingredients unless clearly marked as "missing" with a shopping tip. Units are ounces (oz) and dashes. Keep steps short and numbered.

Return your response as JSON with this exact structure:
{
  "readyToPour": [
    {
      "name": "Cocktail Name",
      "ingredients": [
        {
          "ingredient": "Ingredient Name",
          "amount": "2",
          "unit": "oz"
        }
      ],
      "instructions": [
        "Step 1",
        "Step 2"
      ],
      "notes": "Optional safety notes or tips",
      "glassware": "Glass type",
      "garnish": "Optional garnish"
    }
  ],
  "twistIt": [],
  "almostThere": []
}`;

  const userPrompt = `Using the list of ingredients provided, analyze ALL possible cocktails and split them into 3 categories. Consider classic cocktails, modern favorites, and popular drinks. Include cocktails like Espresso Martini, Negroni, Old Fashioned, Margarita, Moscow Mule, Manhattan, Whiskey Sour, Cosmopolitan, Mojito, Daiquiri, etc. when ingredients allow.

Three clear buckets:
1. Ready to Pour – 100% match (all ingredients in inventory).
2. Twist It – substitutions allowed (e.g., swap bourbon for rye, use different citrus).
3. Almost There – missing 1–2 ingredients (specify what's missing).

Available ingredients: ${ingredients.join(", ")}

Be comprehensive in your analysis. Consider:
- Classic cocktails from the IBA list
- Modern popular cocktails (like Espresso Martini if vodka + coffee liqueur available)
- Regional favorites
- Simple two-ingredient cocktails
- More complex cocktails with multiple ingredients

For "Almost There" category, specify exactly which ingredients are missing. Aim for at least 8-12 total cocktails across all categories when possible.

Please return only valid JSON matching the schema described in the system message.`;

  try {
    const response = await openai.chat.completions.create({
      model: "gpt-4o",
      messages: [
        { role: "system", content: systemMessage },
        { role: "user", content: userPrompt }
      ],
      response_format: { type: "json_object" },
      temperature: 0.7,
      max_tokens: 2000
    });

    const content = response.choices[0].message.content;
    if (!content) {
      throw new Error("No content received from OpenAI");
    }

    const parsedResponse = JSON.parse(content);
    const validatedResponse = cocktailCategoriesSchema.parse(parsedResponse);
    
    return validatedResponse;
  } catch (error) {
    console.error("Error generating cocktails:", error);
    throw new Error("Failed to generate cocktails: " + (error instanceof Error ? error.message : "Unknown error"));
  }
}