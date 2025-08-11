import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Check, ChevronDown, ChevronUp } from "lucide-react";
import type { Ingredient, CocktailCategories } from "@shared/schema";

type View = "landing" | "ingredients" | "subtype-selection" | "item-selection" | "cocktails";
type IngredientsByType = Record<string, Record<string, Ingredient[]>>;

export default function Home() {
  const [currentView, setCurrentView] = useState<View>("landing");
  const [sessionId] = useState(() => Math.random().toString(36).substring(7));
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedSubType, setSelectedSubType] = useState<string>("");
  const [expandedSubTypes, setExpandedSubTypes] = useState<Record<string, boolean>>({});
  const [cocktails, setCocktails] = useState<CocktailCategories | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch grouped ingredients by type
  const { data: ingredientsByType } = useQuery<IngredientsByType>({
    queryKey: ["/api/ingredients/grouped"],
    enabled: currentView === "ingredients",
  });

  // Fetch user's bar inventory
  const { data: barInventory } = useQuery({
    queryKey: ["/api/bar-inventory", sessionId],
    enabled: currentView === "ingredients",
  });

  const userIngredients = (barInventory as { ingredients: string[] })?.ingredients || [];

  // Add ingredient mutation
  const addIngredientMutation = useMutation({
    mutationFn: async (ingredientName: string) => {
      const updatedIngredients = [...userIngredients, ingredientName];
      return apiRequest("PUT", `/api/bar-inventory/${sessionId}`, {
        ingredients: updatedIngredients,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bar-inventory", sessionId] });
      toast({
        title: "Ingredient added",
        description: "Successfully added to your bar",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to add ingredient",
        variant: "destructive",
      });
    },
  });

  // Remove ingredient mutation
  const removeIngredientMutation = useMutation({
    mutationFn: async (ingredientName: string) => {
      const updatedIngredients = userIngredients.filter((name: string) => name !== ingredientName);
      return apiRequest("PUT", `/api/bar-inventory/${sessionId}`, {
        ingredients: updatedIngredients,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bar-inventory", sessionId] });
      toast({
        title: "Ingredient removed",
        description: "Successfully removed from your bar",
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to remove ingredient",
        variant: "destructive",
      });
    },
  });

  // Generate cocktails mutation
  const generateCocktailsMutation = useMutation({
    mutationFn: async (): Promise<CocktailCategories> => {
      const response = await apiRequest("POST", `/api/cocktails/generate/${sessionId}`, {});
      return response.json() as Promise<CocktailCategories>;
    },
    onSuccess: (data: CocktailCategories) => {
      setCocktails(data);
      setCurrentView("cocktails");
      toast({
        title: "Cocktails Generated!",
        description: "Found cocktails you can make with your ingredients",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to generate cocktails",
        variant: "destructive",
      });
    },
  });

  const handleAddIngredient = (ingredientName: string) => {
    if (userIngredients.includes(ingredientName)) {
      toast({
        title: "Already added",
        description: "This ingredient is already in your bar",
        variant: "destructive",
      });
      return;
    }
    addIngredientMutation.mutate(ingredientName);
  };

  const handleRemoveIngredient = (ingredientName: string) => {
    removeIngredientMutation.mutate(ingredientName);
  };

  const toggleSubType = (subType: string) => {
    setExpandedSubTypes(prev => ({
      ...prev,
      [subType]: !prev[subType]
    }));
  };

  // Helper function to count ingredients by type
  const getCountByType = (type: string) => {
    if (!ingredientsByType || !ingredientsByType[type]) return 0;
    
    let count = 0;
    Object.values(ingredientsByType[type]).forEach(ingredients => {
      ingredients.forEach(ingredient => {
        if (userIngredients.includes(ingredient.name)) {
          count++;
        }
      });
    });
    return count;
  };

  // Helper function to count ingredients by subtype
  const getCountBySubType = (type: string, subType: string) => {
    if (!ingredientsByType || !ingredientsByType[type] || !ingredientsByType[type][subType]) return 0;
    
    return ingredientsByType[type][subType].filter(ingredient => 
      userIngredients.includes(ingredient.name)
    ).length;
  };

  // Landing Page View
  if (currentView === "landing") {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        {/* Header */}
        <header className="pt-8 pb-4">
          <div className="max-w-md mx-auto px-6">
            <h1 className="text-2xl font-bold text-center text-near-black">BarCraft</h1>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col justify-center px-6">
          <div className="max-w-md mx-auto w-full space-y-8">
            
            {/* Welcome Message */}
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-semibold text-near-black">Welcome to your home bar</h2>
              <p className="text-lg text-gray-600">Craft perfect cocktails with what you have</p>
            </div>

            {/* Action Button */}
            <div className="space-y-4">
              <Button 
                onClick={() => setCurrentView("ingredients")}
                className="w-full bg-ios-blue hover:bg-blue-600 text-white font-medium py-4 px-6 rounded-2xl transition-colors duration-200 text-lg shadow-sm h-auto"
              >
                Stock My Bar
              </Button>
            </div>

            {/* Subtle hint */}
            <p className="text-center text-sm text-gray-500">
              Start by adding ingredients to discover what you can make
            </p>
          </div>
        </main>

        {/* Footer */}
        <footer className="py-6">
          <div className="max-w-md mx-auto px-6">
            <p className="text-center text-xs text-gray-400">
              Powered by AI • Made for home bartenders
            </p>
          </div>
        </footer>
      </div>
    );
  }

  // Three-Column Ingredient Selection View
  if (currentView === "ingredients") {
    if (!ingredientsByType) {
      return (
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-center">
            <p className="text-gray-500">Loading ingredients...</p>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col bg-white">
        {/* Header with Back Button */}
        <header className="pt-8 pb-4 border-b border-gray-100">
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setCurrentView("landing")}
              className="text-ios-blue font-medium p-0 h-auto hover:bg-transparent"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Home
            </Button>
            <h1 className="text-xl font-semibold">Bar Inventory</h1>
            <div className="text-sm text-gray-500">{userIngredients.length} items</div>
          </div>
        </header>

        {/* Three Column Layout */}
        <main className="flex-1 px-6 py-6">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Spirits Column */}
              <Card className="h-fit">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-center">
                    Spirits {getCountByType("Spirits") > 0 && `(${getCountByType("Spirits")})`}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {ingredientsByType.Spirits && Object.entries(ingredientsByType.Spirits).map(([subType, ingredients]) => (
                    <div key={subType} className="space-y-2">
                      <Button
                        variant="ghost"
                        onClick={() => toggleSubType(subType)}
                        className="w-full justify-between p-3 h-auto text-left hover:bg-light-gray"
                      >
                        <span className="font-medium">
                          {subType} {getCountBySubType("Spirits", subType) > 0 && `(${getCountBySubType("Spirits", subType)})`}
                        </span>
                        {expandedSubTypes[subType] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                      
                      {expandedSubTypes[subType] && (
                        <div className="pl-4 space-y-1">
                          {ingredients.map((ingredient) => (
                            <div key={ingredient.id} className="flex items-center justify-between">
                              <span className="text-sm">{ingredient.name}</span>
                              <Button
                                size="sm"
                                variant={userIngredients.includes(ingredient.name) ? "default" : "outline"}
                                onClick={() => {
                                  if (userIngredients.includes(ingredient.name)) {
                                    handleRemoveIngredient(ingredient.name);
                                  } else {
                                    handleAddIngredient(ingredient.name);
                                  }
                                }}
                                className="h-6 w-6 p-0"
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-3 h-3" /> : "+"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Liqueurs Column */}
              <Card className="h-fit">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-center">
                    Liqueurs {getCountByType("Liqueurs") > 0 && `(${getCountByType("Liqueurs")})`}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {ingredientsByType.Liqueurs && Object.entries(ingredientsByType.Liqueurs).map(([subType, ingredients]) => (
                    <div key={subType} className="space-y-2">
                      <Button
                        variant="ghost"
                        onClick={() => toggleSubType(subType)}
                        className="w-full justify-between p-3 h-auto text-left hover:bg-light-gray"
                      >
                        <span className="font-medium">
                          {subType} {getCountBySubType("Liqueurs", subType) > 0 && `(${getCountBySubType("Liqueurs", subType)})`}
                        </span>
                        {expandedSubTypes[subType] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                      
                      {expandedSubTypes[subType] && (
                        <div className="pl-4 space-y-1">
                          {ingredients.map((ingredient) => (
                            <div key={ingredient.id} className="flex items-center justify-between">
                              <span className="text-sm">{ingredient.name}</span>
                              <Button
                                size="sm"
                                variant={userIngredients.includes(ingredient.name) ? "default" : "outline"}
                                onClick={() => {
                                  if (userIngredients.includes(ingredient.name)) {
                                    handleRemoveIngredient(ingredient.name);
                                  } else {
                                    handleAddIngredient(ingredient.name);
                                  }
                                }}
                                className="h-6 w-6 p-0"
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-3 h-3" /> : "+"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Bar Pantry Column */}
              <Card className="h-fit">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-center">
                    Bar Pantry {getCountByType("Bar Pantry") > 0 && `(${getCountByType("Bar Pantry")})`}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {ingredientsByType["Bar Pantry"] && Object.entries(ingredientsByType["Bar Pantry"]).map(([subType, ingredients]) => (
                    <div key={subType} className="space-y-2">
                      <Button
                        variant="ghost"
                        onClick={() => toggleSubType(subType)}
                        className="w-full justify-between p-3 h-auto text-left hover:bg-light-gray"
                      >
                        <span className="font-medium">
                          {subType} {getCountBySubType("Bar Pantry", subType) > 0 && `(${getCountBySubType("Bar Pantry", subType)})`}
                        </span>
                        {expandedSubTypes[subType] ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </Button>
                      
                      {expandedSubTypes[subType] && (
                        <div className="pl-4 space-y-1">
                          {ingredients.map((ingredient) => (
                            <div key={ingredient.id} className="flex items-center justify-between">
                              <span className="text-sm">{ingredient.name}</span>
                              <Button
                                size="sm"
                                variant={userIngredients.includes(ingredient.name) ? "default" : "outline"}
                                onClick={() => {
                                  if (userIngredients.includes(ingredient.name)) {
                                    handleRemoveIngredient(ingredient.name);
                                  } else {
                                    handleAddIngredient(ingredient.name);
                                  }
                                }}
                                className="h-6 w-6 p-0"
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-3 h-3" /> : "+"}
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </CardContent>
              </Card>

            </div>
            
            {/* Selected Ingredients Summary */}
            {userIngredients.length > 0 && (
              <div className="mt-8 max-w-2xl mx-auto space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-center">Your Bar Inventory ({userIngredients.length} items)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2">
                      {userIngredients.map((ingredient: string) => (
                        <span
                          key={ingredient}
                          className="px-3 py-1 bg-ios-blue text-white text-sm rounded-full"
                        >
                          {ingredient}
                        </span>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Generate Cocktails Button */}
                <div className="text-center">
                  <Button
                    onClick={() => generateCocktailsMutation.mutate()}
                    disabled={generateCocktailsMutation.isPending}
                    className="bg-ios-blue hover:bg-blue-600 text-white font-medium py-4 px-8 rounded-2xl transition-colors duration-200 text-lg h-auto disabled:opacity-50"
                  >
                    {generateCocktailsMutation.isPending ? "Generating..." : "Generate Cocktails"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Cocktails Display View
  if (currentView === "cocktails" && cocktails) {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        {/* Header */}
        <header className="pt-8 pb-4 border-b border-gray-100">
          <div className="max-w-4xl mx-auto px-6 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setCurrentView("ingredients")}
              className="text-ios-blue font-medium p-0 h-auto hover:bg-transparent"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back to Inventory
            </Button>
            <h1 className="text-xl font-semibold">Your Cocktails</h1>
            <div className="text-sm text-gray-500">
              {cocktails.readyToPour.length + cocktails.twistIt.length + cocktails.almostThere.length} recipes
            </div>
          </div>
        </header>

        <main className="flex-1 px-6 py-6">
          <div className="max-w-4xl mx-auto space-y-8">
            
            {/* Ready to Pour */}
            {cocktails.readyToPour.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-green-600 mb-4">Ready to Pour ({cocktails.readyToPour.length})</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {cocktails.readyToPour.map((cocktail, index) => (
                    <Card key={index} className="border-green-200">
                      <CardHeader>
                        <CardTitle className="text-lg">{cocktail.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">Ingredients:</h4>
                          <ul className="text-sm space-y-1">
                            {cocktail.ingredients.map((ing, i) => (
                              <li key={i}>
                                {ing.amount} {ing.unit} {ing.ingredient}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-medium mb-2">Instructions:</h4>
                          <ol className="text-sm space-y-1 list-decimal list-inside">
                            {cocktail.instructions.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                        {cocktail.glassware && (
                          <p className="text-sm text-gray-600">
                            <strong>Glass:</strong> {cocktail.glassware}
                          </p>
                        )}
                        {cocktail.garnish && (
                          <p className="text-sm text-gray-600">
                            <strong>Garnish:</strong> {cocktail.garnish}
                          </p>
                        )}
                        {cocktail.notes && (
                          <p className="text-sm text-orange-600 font-medium">{cocktail.notes}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Twist It */}
            {cocktails.twistIt.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-blue-600 mb-4">Twist It ({cocktails.twistIt.length})</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {cocktails.twistIt.map((cocktail, index) => (
                    <Card key={index} className="border-blue-200">
                      <CardHeader>
                        <CardTitle className="text-lg">{cocktail.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">Ingredients:</h4>
                          <ul className="text-sm space-y-1">
                            {cocktail.ingredients.map((ing, i) => (
                              <li key={i}>
                                {ing.amount} {ing.unit} {ing.ingredient}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-medium mb-2">Instructions:</h4>
                          <ol className="text-sm space-y-1 list-decimal list-inside">
                            {cocktail.instructions.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                        {cocktail.glassware && (
                          <p className="text-sm text-gray-600">
                            <strong>Glass:</strong> {cocktail.glassware}
                          </p>
                        )}
                        {cocktail.garnish && (
                          <p className="text-sm text-gray-600">
                            <strong>Garnish:</strong> {cocktail.garnish}
                          </p>
                        )}
                        {cocktail.notes && (
                          <p className="text-sm text-orange-600 font-medium">{cocktail.notes}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

            {/* Almost There */}
            {cocktails.almostThere.length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-orange-600 mb-4">Almost There ({cocktails.almostThere.length})</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {cocktails.almostThere.map((cocktail, index) => (
                    <Card key={index} className="border-orange-200">
                      <CardHeader>
                        <CardTitle className="text-lg">{cocktail.name}</CardTitle>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <div>
                          <h4 className="font-medium mb-2">Ingredients:</h4>
                          <ul className="text-sm space-y-1">
                            {cocktail.ingredients.map((ing, i) => (
                              <li key={i}>
                                {ing.amount} {ing.unit} {ing.ingredient}
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <h4 className="font-medium mb-2">Instructions:</h4>
                          <ol className="text-sm space-y-1 list-decimal list-inside">
                            {cocktail.instructions.map((step, i) => (
                              <li key={i}>{step}</li>
                            ))}
                          </ol>
                        </div>
                        {cocktail.glassware && (
                          <p className="text-sm text-gray-600">
                            <strong>Glass:</strong> {cocktail.glassware}
                          </p>
                        )}
                        {cocktail.garnish && (
                          <p className="text-sm text-gray-600">
                            <strong>Garnish:</strong> {cocktail.garnish}
                          </p>
                        )}
                        {cocktail.notes && (
                          <p className="text-sm text-orange-600 font-medium">{cocktail.notes}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            )}

          </div>
        </main>
      </div>
    );
  }

  // Default fallback
  return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <p className="text-gray-500">Something went wrong. Please refresh the page.</p>
      </div>
    </div>
  );
}
