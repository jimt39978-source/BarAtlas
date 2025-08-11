import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card } from "@/components/ui/card";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Plus, X } from "lucide-react";
import type { Ingredient } from "@shared/schema";

type View = "landing" | "ingredients" | "recipes";

export default function Home() {
  const [currentView, setCurrentView] = useState<View>("landing");
  const [sessionId] = useState(() => Math.random().toString(36).substring(7));
  const [newIngredient, setNewIngredient] = useState("");
  const [recipeQuery, setRecipeQuery] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Fetch available ingredients
  const { data: availableIngredients = [] } = useQuery<Ingredient[]>({
    queryKey: ["/api/ingredients"],
  });

  // Fetch user's bar inventory
  const { data: barInventory } = useQuery({
    queryKey: ["/api/bar-inventory", sessionId],
    enabled: currentView === "ingredients",
  });

  const userIngredients = barInventory?.ingredients || [];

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
      setNewIngredient("");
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
      const updatedIngredients = userIngredients.filter(name => name !== ingredientName);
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

  const handleAddIngredient = () => {
    if (!newIngredient.trim()) return;
    if (userIngredients.includes(newIngredient.trim())) {
      toast({
        title: "Already added",
        description: "This ingredient is already in your bar",
        variant: "destructive",
      });
      return;
    }
    addIngredientMutation.mutate(newIngredient.trim());
  };

  const handleRemoveIngredient = (ingredientName: string) => {
    removeIngredientMutation.mutate(ingredientName);
  };

  const handleQuickQuery = (query: string) => {
    setRecipeQuery(query);
  };

  const handleSearchRecipes = () => {
    if (!recipeQuery.trim()) return;
    // TODO: Implement OpenAI integration
    toast({
      title: "Coming soon",
      description: "Recipe search with OpenAI will be implemented next",
    });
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

            {/* Action Buttons */}
            <div className="space-y-4">
              <Button 
                onClick={() => setCurrentView("ingredients")}
                className="w-full bg-ios-blue hover:bg-blue-600 text-white font-medium py-4 px-6 rounded-2xl transition-colors duration-200 text-lg shadow-sm h-auto"
              >
                Stock My Bar
              </Button>

              <Button 
                onClick={() => setCurrentView("recipes")}
                variant="secondary"
                className="w-full bg-light-gray hover:bg-gray-200 text-near-black font-medium py-4 px-6 rounded-2xl transition-colors duration-200 text-lg h-auto"
              >
                Find Recipes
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

  // Ingredient Manager View
  if (currentView === "ingredients") {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        {/* Header with Back Button */}
        <header className="pt-8 pb-4 border-b border-gray-100">
          <div className="max-w-md mx-auto px-6 flex items-center justify-between">
            <Button
              variant="ghost"
              onClick={() => setCurrentView("landing")}
              className="text-ios-blue font-medium p-0 h-auto hover:bg-transparent"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Home
            </Button>
            <h1 className="text-xl font-semibold">My Bar</h1>
            <div className="w-12"></div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 px-6 py-6">
          <div className="max-w-md mx-auto space-y-6">
            
            {/* Add Ingredient Form */}
            <div className="space-y-4">
              <h2 className="text-lg font-medium">Add Ingredient</h2>
              <div className="flex space-x-3">
                <Input 
                  value={newIngredient}
                  onChange={(e) => setNewIngredient(e.target.value)}
                  placeholder="e.g., Vodka, Lime juice..."
                  className="flex-1 px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ios-blue focus:border-transparent"
                  onKeyPress={(e) => e.key === "Enter" && handleAddIngredient()}
                />
                <Button 
                  onClick={handleAddIngredient}
                  disabled={addIngredientMutation.isPending}
                  className="bg-ios-blue hover:bg-blue-600 text-white px-6 py-3 rounded-xl font-medium h-auto"
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
            </div>

            {/* Current Ingredients */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium">Current Stock</h2>
                <span className="text-sm text-gray-500">{userIngredients.length} items</span>
              </div>
              
              <div className="space-y-2">
                {userIngredients.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-gray-500">No ingredients added yet</p>
                    <p className="text-sm text-gray-400 mt-1">Start by adding your first ingredient above</p>
                  </div>
                ) : (
                  userIngredients.map((ingredient) => (
                    <Card key={ingredient} className="flex items-center justify-between py-3 px-4 bg-light-gray rounded-xl border-0">
                      <span className="font-medium">{ingredient}</span>
                      <Button
                        onClick={() => handleRemoveIngredient(ingredient)}
                        disabled={removeIngredientMutation.isPending}
                        variant="ghost"
                        className="text-red-500 hover:text-red-600 font-medium text-sm h-auto p-0 hover:bg-transparent"
                      >
                        <X className="w-4 h-4" />
                      </Button>
                    </Card>
                  ))
                )}
              </div>
            </div>

            {/* Action Button */}
            {userIngredients.length > 0 && (
              <div className="pt-4">
                <Button 
                  onClick={() => setCurrentView("recipes")}
                  className="w-full bg-ios-blue hover:bg-blue-600 text-white font-medium py-4 px-6 rounded-2xl transition-colors duration-200 text-lg h-auto"
                >
                  Find Recipes with My Ingredients
                </Button>
              </div>
            )}
          </div>
        </main>
      </div>
    );
  }

  // Recipe Query View
  return (
    <div className="min-h-screen flex flex-col bg-white">
      {/* Header with Back Button */}
      <header className="pt-8 pb-4 border-b border-gray-100">
        <div className="max-w-md mx-auto px-6 flex items-center justify-between">
          <Button
            variant="ghost"
            onClick={() => setCurrentView("landing")}
            className="text-ios-blue font-medium p-0 h-auto hover:bg-transparent"
          >
            <ArrowLeft className="w-4 h-4 mr-1" />
            Home
          </Button>
          <h1 className="text-xl font-semibold">Find Recipes</h1>
          <div className="w-12"></div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-6 py-6">
        <div className="max-w-md mx-auto space-y-6">
          
          {/* Search Form */}
          <div className="space-y-4">
            <h2 className="text-lg font-medium">What would you like to make?</h2>
            <div className="space-y-3">
              <textarea 
                value={recipeQuery}
                onChange={(e) => setRecipeQuery(e.target.value)}
                placeholder="e.g., 'A refreshing summer cocktail with gin' or 'Something sweet with vodka'"
                rows={3}
                className="w-full px-4 py-3 border border-gray-200 rounded-xl focus:ring-2 focus:ring-ios-blue focus:border-transparent outline-none resize-none"
              />
              <Button 
                onClick={handleSearchRecipes}
                className="w-full bg-ios-blue hover:bg-blue-600 text-white font-medium py-4 px-6 rounded-2xl transition-colors duration-200 text-lg h-auto"
              >
                Search Recipes
              </Button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="space-y-3">
            <h3 className="text-base font-medium text-gray-700">Quick Ideas</h3>
            <div className="grid grid-cols-2 gap-3">
              <Button
                onClick={() => handleQuickQuery("Classic cocktails")}
                variant="secondary"
                className="bg-light-gray hover:bg-gray-200 text-near-black py-3 px-4 rounded-xl transition-colors duration-200 text-sm font-medium text-left justify-start h-auto"
              >
                Classic cocktails
              </Button>
              <Button
                onClick={() => handleQuickQuery("Low alcohol drinks")}
                variant="secondary"
                className="bg-light-gray hover:bg-gray-200 text-near-black py-3 px-4 rounded-xl transition-colors duration-200 text-sm font-medium text-left justify-start h-auto"
              >
                Low alcohol
              </Button>
              <Button
                onClick={() => handleQuickQuery("Fruity cocktails")}
                variant="secondary"
                className="bg-light-gray hover:bg-gray-200 text-near-black py-3 px-4 rounded-xl transition-colors duration-200 text-sm font-medium text-left justify-start h-auto"
              >
                Fruity drinks
              </Button>
              <Button
                onClick={() => handleQuickQuery("Strong and simple cocktails")}
                variant="secondary"
                className="bg-light-gray hover:bg-gray-200 text-near-black py-3 px-4 rounded-xl transition-colors duration-200 text-sm font-medium text-left justify-start h-auto"
              >
                Strong & simple
              </Button>
            </div>
          </div>

          {/* Show current bar ingredients if available */}
          {userIngredients.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-base font-medium text-gray-700">Your current ingredients:</h3>
              <div className="flex flex-wrap gap-2">
                {userIngredients.map((ingredient) => (
                  <span
                    key={ingredient}
                    className="px-3 py-1 bg-light-gray text-near-black text-sm rounded-full"
                  >
                    {ingredient}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
