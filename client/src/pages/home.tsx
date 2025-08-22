import { useState, useRef, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ArrowLeft, Check, ChevronDown, ChevronUp, Save, FolderOpen, Martini, Sparkles, Settings, BarChart3, X, Search, Camera, Wine, Package, Brain, BookOpen, Home as HomeIcon } from "lucide-react";
import type { Ingredient, CocktailCategories, SavedBar } from "@shared/schema";
import { ScanBarCard } from "@/components/ScanBarCard";
import { BuyUsACocktailButton } from "@/components/BuyUsACocktailButton";

type View = "landing" | "ingredients" | "subtype-selection" | "item-selection" | "cocktails";
type IngredientsByType = Record<string, Record<string, Ingredient[]>>;

export default function Home() {
  const [currentView, setCurrentView] = useState<View>("landing");
  const [cameFromScan, setCameFromScan] = useState(false);
  const [sessionId] = useState(() => {
    let id = localStorage.getItem("sessionId");
    if (!id) {
      id = Math.random().toString(36).substring(7);
      localStorage.setItem("sessionId", id);
    }
    return id;
  });
  const [selectedType, setSelectedType] = useState<string>("");
  const [selectedSubType, setSelectedSubType] = useState<string>("");
  const [expandedSubTypes, setExpandedSubTypes] = useState<Record<string, boolean>>({});
  const [expandedRecipes, setExpandedRecipes] = useState<Record<string, boolean>>({});
  const [cocktails, setCocktails] = useState<CocktailCategories | null>(null);
  const [showSaveBarDialog, setShowSaveBarDialog] = useState(false);
  const [saveBarName, setSaveBarName] = useState("");
  const [selectedSavedBar, setSelectedSavedBar] = useState("");
  const [savedBarFilter, setSavedBarFilter] = useState("");
  const [showSavedBarDropdown, setShowSavedBarDropdown] = useState(false);
  const savedBarDropdownRef = useRef<HTMLDivElement>(null);
  
  // Filter states
  const [selectedBaseSpirits, setSelectedBaseSpirits] = useState<Set<string>>(new Set());
  const [selectedFlavors, setSelectedFlavors] = useState<Set<string>>(new Set());
  const [selectedDifficulty, setSelectedDifficulty] = useState<Set<string>>(new Set());
  const [showLowCalorieOnly, setShowLowCalorieOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (savedBarDropdownRef.current && !savedBarDropdownRef.current.contains(event.target as Node)) {
        setShowSavedBarDropdown(false);
      }
    }

    if (showSavedBarDropdown) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [showSavedBarDropdown]);

  // Toggle recipe expansion
  const toggleRecipe = (recipeId: string) => {
    setExpandedRecipes(prev => {
      const isCurrentlyExpanded = prev[recipeId];
      if (isCurrentlyExpanded) {
        // If clicking on an expanded card, just close it
        const { [recipeId]: _, ...rest } = prev;
        return rest;
      } else {
        // If clicking on a collapsed card, close all others and open this one
        return { [recipeId]: true };
      }
    });
  };

  // Clear expanded recipes when cocktails change
  useEffect(() => {
    setExpandedRecipes({});
  }, [cocktails]);

  // Filter cocktails based on selected filters
  const filterCocktails = (cocktailList: any[]) => {
    return cocktailList.filter(cocktail => {
      // Base spirit filter
      if (selectedBaseSpirits.size > 0 && (!cocktail.base_spirit || !selectedBaseSpirits.has(cocktail.base_spirit))) {
        return false;
      }
      
      // Flavor filter - check if any selected flavor matches any flavor in the cocktail's palette
      if (selectedFlavors.size > 0) {
        if (!cocktail.flavor_palette) return false;
        const cocktailFlavors = cocktail.flavor_palette.split(';').map((f: string) => f.trim());
        const hasMatchingFlavor = cocktailFlavors.some((flavor: string) => selectedFlavors.has(flavor));
        if (!hasMatchingFlavor) return false;
      }
      
      // Difficulty filter
      if (selectedDifficulty.size > 0 && (!cocktail.complexity || !selectedDifficulty.has(cocktail.complexity))) {
        return false;
      }
      
      // Low calorie filter
      if (showLowCalorieOnly && cocktail.low_calorie !== "Yes") {
        return false;
      }
      
      return true;
    });
  };

  // Get unique values for filter options
  const getFilterOptions = () => {
    if (!cocktails) return { baseSpirits: [], flavors: [], difficulties: [] };
    
    const allCocktails = [...cocktails.exactMatches, ...cocktails.twists];
    
    const baseSpirits = Array.from(new Set(allCocktails.map(c => c.base_spirit).filter(Boolean))).sort();
    const difficulties = Array.from(new Set(allCocktails.map(c => c.complexity).filter(Boolean))).sort();
    
    // Extract all unique flavors from flavor palettes
    const allFlavors = new Set<string>();
    allCocktails.forEach(cocktail => {
      if (cocktail.flavor_palette) {
        cocktail.flavor_palette.split(';').forEach((flavor: string) => {
          allFlavors.add(flavor.trim());
        });
      }
    });
    const flavors = Array.from(allFlavors).sort();
    
    return { baseSpirits, flavors, difficulties };
  };

  const { baseSpirits, flavors, difficulties } = getFilterOptions();

  // Toggle filter selections
  const toggleBaseSpirit = (spirit: string) => {
    setSelectedBaseSpirits(prev => {
      const newSet = new Set(prev);
      if (newSet.has(spirit)) {
        newSet.delete(spirit);
      } else {
        newSet.add(spirit);
      }
      return newSet;
    });
  };

  const toggleFlavor = (flavor: string) => {
    setSelectedFlavors(prev => {
      const newSet = new Set(prev);
      if (newSet.has(flavor)) {
        newSet.delete(flavor);
      } else {
        newSet.add(flavor);
      }
      return newSet;
    });
  };

  const toggleDifficulty = (difficulty: string) => {
    setSelectedDifficulty(prev => {
      const newSet = new Set(prev);
      if (newSet.has(difficulty)) {
        newSet.delete(difficulty);
      } else {
        newSet.add(difficulty);
      }
      return newSet;
    });
  };

  const clearAllFilters = () => {
    setSelectedBaseSpirits(new Set());
    setSelectedFlavors(new Set());
    setSelectedDifficulty(new Set());
    setShowLowCalorieOnly(false);
  };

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
      // Scroll to top of page when cocktails load
      window.scrollTo({ top: 0, behavior: 'smooth' });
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

  // Update bar inventory mutation (shared by load saved bar)
  const updateBarInventoryMutation = useMutation({
    mutationFn: async (ingredients: string[]) => {
      return apiRequest("PUT", `/api/bar-inventory/${sessionId}`, {
        ingredients,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/bar-inventory", sessionId] });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to update bar inventory",
        variant: "destructive",
      });
    },
  });

  // Save bar mutation
  const saveBarMutation = useMutation({
    mutationFn: async (name: string) => {
      return apiRequest("POST", "/api/saved-bars", {
        name,
        ingredients: userIngredients,
      });
    },
    onSuccess: () => {
      // Invalidate saved bars cache to refetch the updated list
      queryClient.invalidateQueries({ queryKey: ["/api/saved-bars"] });
      toast({
        title: "Success",
        description: `Bar "${saveBarName}" saved successfully!`,
      });
      setShowSaveBarDialog(false);
      setSaveBarName("");
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to save bar",
        variant: "destructive",
      });
    },
  });

  // Load saved bar mutation
  const loadSavedBarMutation = useMutation({
    mutationFn: async (name: string) => {
      const response = await fetch(`/api/saved-bars/${encodeURIComponent(name)}`);
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to load saved bar');
      }
      const savedBar: SavedBar = await response.json();
      return savedBar;
    },
    onSuccess: (savedBar: SavedBar) => {
      // Update the current bar inventory with the saved bar's ingredients
      updateBarInventoryMutation.mutate(savedBar.ingredients, {
        onSuccess: () => {
          toast({
            title: "Success", 
            description: `Loaded bar "${savedBar.name}" with ${savedBar.ingredients.length} ingredients`,
          });
          setCurrentView("ingredients");
        }
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to load saved bar",
        variant: "destructive",
      });
    },
  });

  // Get all saved bars - always fetch when component mounts
  const { data: savedBars } = useQuery<SavedBar[]>({
    queryKey: ["/api/saved-bars"],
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
    setExpandedSubTypes(prev => {
      const isCurrentlyExpanded = prev[subType];
      if (isCurrentlyExpanded) {
        // If clicking on an expanded subtype, just close it
        const { [subType]: _, ...rest } = prev;
        return rest;
      } else {
        // If clicking on a collapsed subtype, close all others and open this one
        return { [subType]: true };
      }
    });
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
      <div className="min-h-screen flex flex-col dim-lighting">
        {/* Header Banner */}
        <header className="forest-panel ambient-shadow relative overflow-hidden pt-8 pb-4">
          <div className="absolute inset-0 ambient-glow opacity-30" />
          <div className="max-w-md mx-auto px-6 relative z-10">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-cream">Bar Atlas</h1>
              <p className="text-sm text-cream/70 mt-1">The modern home bartender's companion</p>
            </div>
          </div>
        </header>

        {/* Hero Section */}
        <main className="flex-1 flex flex-col justify-center px-6 pt-8">
          <div className="max-w-md mx-auto w-full space-y-6">
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-semibold text-cream animate-fade-in">
                Curate Your Cocktails.<br />
                Master Your Bar.
              </h2>
              <p className="text-lg text-muted animate-fade-in">
                Discover, create, and master the art of mixology with the spirits you own.
              </p>
            </div>
            
            {/* Centered Button */}
            <div className="flex justify-center">
              <Button
                onClick={() => setCurrentView("ingredients")}
                className="px-8 py-3 bourbon-button animate-fade-in"
                data-testid="button-begin-journey"
              >
                Begin Your Journey
              </Button>
            </div>
          </div>
        </main>

        {/* How It Works Section */}
        <section className="px-6 pb-8">
          <div className="max-w-4xl mx-auto w-full">
            <h3 className="text-2xl font-semibold text-cream mb-6 text-center">How It Works</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Step 1 */}
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 rounded-full bg-hunter-green/20 flex items-center justify-center mb-2 border border-brass/50">
                    <Camera className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">Scan Your Bar</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">Scan bottles or add ingredients manually.</p>
                  </div>
                </div>
              </Card>
              {/* Step 2 */}
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 rounded-full bg-hunter-green/20 flex items-center justify-center mb-2 border border-brass/50">
                    <Sparkles className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">Discover Cocktails</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">Get AI-powered classic and creative suggestions.</p>
                  </div>
                </div>
              </Card>
              {/* Step 3 */}
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 rounded-full bg-hunter-green/20 flex items-center justify-center mb-2 border border-brass/50">
                    <Wine className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">Create & Enjoy</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">Follow step-by-step instructions to craft.</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Why Bar Atlas Section */}
        <section className="px-6 pb-8">
          <div className="max-w-4xl mx-auto w-full">
            <h3 className="text-2xl font-semibold text-cream mb-6 text-center">Why Bar Atlas?</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-hunter-green/20 border border-brass/50 mb-2">
                    <Package className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">Your Bar, Your Rules</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">Perfectly tailored suggestions based on your unique collection.</p>
                  </div>
                </div>
              </Card>
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-hunter-green/20 border border-brass/50 mb-2">
                    <Brain className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">AI-Powered Alchemy</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">Sophisticated twists and intelligent ingredient swaps.</p>
                  </div>
                </div>
              </Card>
              <Card className="p-3 stock-card animate-fade-in">
                <div className="flex flex-col items-center text-center">
                  <div className="w-8 h-8 flex-shrink-0 flex items-center justify-center rounded-full bg-hunter-green/20 border border-brass/50 mb-2">
                    <BookOpen className="w-4 h-4 text-brass" />
                  </div>
                  <div>
                    <h4 className="text-lg font-semibold text-muted-foreground">Curated Library</h4>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">221+ classic and contemporary cocktail recipes.</p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>



        {/* CTA Section */}
        <section className="px-6 pb-8">
          <div className="max-w-md mx-auto w-full">
            <Card className="p-4 stock-card text-center animate-fade-in">
              <h2 className="text-2xl font-semibold text-cream mb-2">
                Master the Moment.
              </h2>
              <p className="text-lg text-muted mb-4">
                Start with Bar Atlas and turn every pour into a perfect experience.
              </p>
              <Button
                onClick={() => setCurrentView("ingredients")}
                className="w-full bourbon-button"
                data-testid="button-get-started"
              >
                Get Started Now
              </Button>
            </Card>
          </div>
        </section>

        {/* Footer */}
        <footer className="px-6 py-4 text-center">
          <p className="text-cream/50 text-sm">© 2025 Bar Atlas. Craft your legacy, one cocktail at a time.</p>
        </footer>
      </div>
    );
  }

  // Ingredients Page View
  if (currentView === "ingredients") {
    return (
      <div className="min-h-screen flex flex-col dim-lighting">
        {/* Header */}
        <header className="forest-panel ambient-shadow relative overflow-hidden pt-8 pb-4">
          <div className="absolute inset-0 ambient-glow opacity-30" />
          <div className="relative z-10">
            {/* Home Button - Absolute positioned in top left */}
            <Button
              onClick={() => setCurrentView("landing")}
              variant="ghost"
              size="icon"
              className="absolute top-2 left-4 text-cream hover:bg-cream/10 z-20"
              data-testid="button-home"
            >
              <HomeIcon className="w-5 h-5" />
            </Button>
            {/* Centered Title */}
            <div className="max-w-md mx-auto px-6">
              <div className="text-center">
                <h1 className="text-2xl font-bold text-cream">Bar Atlas</h1>
                <p className="text-sm text-cream/70 mt-1">The modern home bartender's companion</p>
              </div>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex flex-col justify-center px-6 pt-12">
          <div className="max-w-md mx-auto w-full space-y-8">
            
            {/* Welcome Message */}
            <div className="text-center space-y-3">
              <h2 className="text-3xl font-semibold text-cream">Welcome to your home bar</h2>
              <p className="text-lg text-muted">Craft perfect cocktails with what you have</p>
            </div>

            {/* Action Options */}
            <div className="grid gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Manual Setup Card */}
                <Card className="p-4 flex flex-col justify-between stock-card">
                  <div>
                    <h3 className="text-lg font-semibold flex items-center">
                      <Martini className="w-5 h-5 mr-2 text-brass" />
                      Setup My Bar
                    </h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-snug">
                      Browse and select from our curated catalog of 150+ premium ingredients.
                    </p>
                  </div>
                  <div className="mt-4">
                    <Button 
                      onClick={() => {
                        setCameFromScan(false);
                        setCurrentView("ingredients");
                      }}
                      className="w-full bourbon-button"
                      data-testid="button-manual-setup"
                    >
                      Stock My Bar
                    </Button>
                  </div>
                </Card>
                
                {/* Scan Bar Card */}
                <ScanBarCard onScanComplete={() => {
                  setCameFromScan(true);
                  setCurrentView("ingredients");
                }} />
              </div>

              {/* Load Saved Bar Card */}
              {savedBars && savedBars.length > 0 && (
                <Card className="p-3 stock-card">
                  <div>
                    <h3 className="text-lg font-semibold flex items-center mb-2">
                      <FolderOpen className="w-5 h-5 mr-2 text-brass" />
                      Load Saved Bar
                    </h3>
                    <div className="flex gap-2 items-center">
                      <div className="flex-1 relative" ref={savedBarDropdownRef}>
                        <Input
                          placeholder="Search and select a saved bar..."
                          value={savedBarFilter}
                          onChange={(e) => setSavedBarFilter(e.target.value)}
                          onFocus={() => setShowSavedBarDropdown(true)}
                          className="bg-burgundy/10 border-brass/30 text-cream placeholder:text-muted focus:ring-brass/50 focus:border-brass/50"
                          style={{ backgroundColor: 'rgba(75, 30, 41, 0.1)', color: '#F5F1E8' }}
                          data-testid="input-filter-bars"
                        />
                        {showSavedBarDropdown && (
                          <div className="absolute top-full left-0 right-0 mt-1 bg-burgundy/10 border border-brass/30 rounded-md shadow-lg z-50 max-h-60 overflow-auto stock-card">
                            {savedBars
                              .filter((savedBar) => 
                                savedBar.name.toLowerCase().includes(savedBarFilter.toLowerCase())
                              )
                              .map((savedBar) => (
                              <button
                                key={savedBar.name} 
                                onClick={() => {
                                  setSelectedSavedBar(savedBar.name);
                                  setSavedBarFilter(savedBar.name);
                                  setShowSavedBarDropdown(false);
                                }}
                                className="w-full px-3 py-2 text-left hover:bg-burgundy/20 cursor-pointer focus:bg-burgundy/20 text-cream"
                                data-testid={`option-bar-${savedBar.name}`}
                              >
                                <div className="flex justify-between items-center">
                                  <span className="font-medium text-cream">{savedBar.name}</span>
                                  <span className="text-xs text-brass ml-3 font-normal">
                                    {savedBar.ingredients.length} items
                                  </span>
                                </div>
                              </button>
                            ))}
                            {savedBars.filter((savedBar) => 
                              savedBar.name.toLowerCase().includes(savedBarFilter.toLowerCase())
                            ).length === 0 && savedBarFilter && (
                              <div className="px-3 py-2 text-sm text-muted-foreground">
                                No bars found matching "{savedBarFilter}"
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                      <Button
                        onClick={() => selectedSavedBar && loadSavedBarMutation.mutate(selectedSavedBar)}
                        disabled={!selectedSavedBar || loadSavedBarMutation.isPending}
                        className="bourbon-button px-4 py-2"
                        data-testid="button-load-selected-bar"
                      >
                        {loadSavedBarMutation.isPending ? "Loading..." : "Load"}
                      </Button>
                    </div>
                  </div>
                </Card>
              )}
            </div>

            {/* Subtle hint */}
            <p className="text-center text-sm text-muted">
              Start by adding ingredients to discover what you can make
            </p>
          </div>
        </main>

        {/* Footer */}
        <footer className="py-6">
          <div className="max-w-md mx-auto px-6 space-y-3">
            <div className="text-center">
              <BuyUsACocktailButton variant="footer" />
            </div>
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
      <div className="min-h-screen flex flex-col dim-lighting">
        {/* Header with Back Button */}
        <header className="forest-panel ambient-shadow relative overflow-hidden pt-8 pb-4">
          <div className="absolute inset-0 ambient-glow opacity-30" />
          <div className="max-w-6xl mx-auto px-6 flex items-center justify-between relative z-10">
            <Button
              variant="ghost"
              onClick={() => {
                setCameFromScan(false);
                setCurrentView("landing");
              }}
              className="text-brass font-medium p-0 h-auto hover:bg-transparent hover:text-cream"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Home
            </Button>
            <h1 className="text-xl font-semibold text-secondary-foreground">Bar Inventory</h1>
            <div className="flex items-center gap-2">
              <div className="text-sm text-cream">{userIngredients.length} items</div>
            </div>
          </div>
        </header>

        {/* Scan completion message */}
        {cameFromScan && (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4 mx-6 mt-4">
            <div className="max-w-6xl mx-auto">
              <p className="text-green-800 text-sm">
                ✅ Your bar has been updated with scanned items! Please review and add any missing ingredients below.
              </p>
            </div>
          </div>
        )}

        {/* Three Column Layout */}
        <main className="flex-1 px-6 py-6">
          <div className="max-w-6xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              
              {/* Spirits Column */}
              <Card className="h-fit stock-card">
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
                                className={`h-8 w-8 p-0 flex items-center justify-center ${
                                  userIngredients.includes(ingredient.name) 
                                    ? 'ingredient-check-btn' 
                                    : 'ingredient-plus-btn'
                                }`}
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-4 h-4" /> : "+"}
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
              <Card className="h-fit stock-card">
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
                                className={`h-8 w-8 p-0 flex items-center justify-center ${
                                  userIngredients.includes(ingredient.name) 
                                    ? 'ingredient-check-btn' 
                                    : 'ingredient-plus-btn'
                                }`}
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-4 h-4" /> : "+"}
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
              <Card className="h-fit stock-card">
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
                                className={`h-8 w-8 p-0 flex items-center justify-center ${
                                  userIngredients.includes(ingredient.name) 
                                    ? 'ingredient-check-btn' 
                                    : 'ingredient-plus-btn'
                                }`}
                              >
                                {userIngredients.includes(ingredient.name) ? <Check className="w-4 h-4" /> : "+"}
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
              <div className="mt-8 w-full space-y-6">
                <Card className="stock-card mx-auto max-w-4xl">
                  <CardHeader>
                    <CardTitle className="text-center text-cream">Your Bar Inventory ({userIngredients.length} items)</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex flex-wrap gap-2 justify-center">
                      {userIngredients.map((ingredient: string) => (
                        <div
                          key={ingredient}
                          className="flex items-center gap-1 px-3 py-1 bg-brass text-burgundy text-sm rounded-full font-medium"
                        >
                          <span>{ingredient}</span>
                          <button
                            onClick={() => handleRemoveIngredient(ingredient)}
                            className="ml-1 p-0.5 hover:bg-burgundy/20 rounded-full transition-colors"
                            data-testid={`button-remove-${ingredient.replace(/\s+/g, '-').toLowerCase()}`}
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>

                {/* Action Buttons */}
                <div className="text-center space-y-4">
                  <div className="flex gap-4 justify-center">
                    <Button
                      onClick={() => setShowSaveBarDialog(true)}
                      disabled={saveBarMutation.isPending}
                      className="bourbon-button font-medium py-3 px-6 rounded-2xl transition-colors duration-200 text-lg h-auto"
                      data-testid="button-save-bar"
                    >
                      <Save className="w-4 h-4 mr-2" />
                      {saveBarMutation.isPending ? "Saving..." : "Save Bar"}
                    </Button>
                    <Button
                      onClick={() => generateCocktailsMutation.mutate()}
                      disabled={generateCocktailsMutation.isPending}
                      className="bourbon-button font-medium py-3 px-6 rounded-2xl transition-colors duration-200 text-lg h-auto"
                      data-testid="button-generate-cocktails"
                    >
                      <Sparkles className="w-4 h-4 mr-2" />
                      {generateCocktailsMutation.isPending ? "Generating..." : "Generate Cocktails"}
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>

        {/* Save Bar Dialog */}
        <Dialog open={showSaveBarDialog} onOpenChange={setShowSaveBarDialog}>
          <DialogContent className="stock-card max-w-md">
            <DialogHeader>
              <DialogTitle className="text-cream">Save Your Bar</DialogTitle>
              <DialogDescription className="text-muted">
                Save your current bar inventory to easily reload it later.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <Label htmlFor="bar-name" className="text-cream">Bar Name (minimum 5 characters)</Label>
                <Input
                  id="bar-name"
                  value={saveBarName}
                  onChange={(e) => setSaveBarName(e.target.value)}
                  placeholder="Enter a name for your bar..."
                  className="mt-1"
                  data-testid="input-bar-name"
                />
              </div>
              <div className="text-sm text-muted">
                This will save your current {userIngredients.length} ingredients as a reusable bar setup.
              </div>
              <div className="flex gap-3 justify-end">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowSaveBarDialog(false);
                    setSaveBarName("");
                  }}
                  className="text-muted hover:text-cream"
                  data-testid="button-cancel-save"
                >
                  Cancel
                </Button>
                <Button
                  onClick={() => saveBarMutation.mutate(saveBarName)}
                  disabled={saveBarName.length < 5 || saveBarMutation.isPending}
                  className="bourbon-button"
                  data-testid="button-confirm-save"
                >
                  {saveBarMutation.isPending ? "Saving..." : "Save Bar"}
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Footer */}
        <footer className="py-6">
          <div className="max-w-6xl mx-auto px-6">
            <div className="text-center">
              <BuyUsACocktailButton variant="footer" />
            </div>
          </div>
        </footer>
      </div>
    );
  }

  // Cocktails Display View
  if (currentView === "cocktails" && cocktails) {
    return (
      <div className="min-h-screen flex flex-col dim-lighting">
        {/* Header */}
        <header className="forest-panel ambient-shadow relative overflow-hidden pt-8 pb-4">
          <div className="absolute inset-0 ambient-glow opacity-30" />
          <div className="max-w-4xl mx-auto px-6 flex items-center justify-between relative z-10">
            <Button
              variant="ghost"
              onClick={() => setCurrentView("ingredients")}
              className="text-brass font-medium p-0 h-auto hover:bg-transparent hover:text-cream"
            >
              <ArrowLeft className="w-4 h-4 mr-1" />
              Back to Inventory
            </Button>
            <h1 className="text-xl font-semibold text-secondary-foreground">Your Cocktails</h1>
            <div className="flex items-center gap-2">
              <div className="text-sm text-cream">
                {cocktails.exactMatches.length + cocktails.twists.length} recipes
              </div>
              <BuyUsACocktailButton />
            </div>
          </div>
        </header>

        <main className="flex-1 px-6 py-6">
          <div className="max-w-4xl mx-auto space-y-8">
            
            {/* Total Count */}
            <div className="text-center">
              <p className="text-lg text-cream font-medium">
                We found a total of <span className="text-brass font-bold">{filterCocktails(cocktails.exactMatches).length + filterCocktails(cocktails.twists).length}</span> cocktails possible with your ingredients
                {(selectedBaseSpirits.size > 0 || selectedFlavors.size > 0 || selectedDifficulty.size > 0 || showLowCalorieOnly) && (
                  <span className="text-muted text-base ml-2">
                    (filtered from {cocktails.exactMatches.length + cocktails.twists.length} total)
                  </span>
                )}
              </p>
            </div>

            {/* Filter Controls */}
            <Card className="stock-card">
              <CardHeader 
                className="py-3 cursor-pointer hover:bg-brass-10 transition-colors"
                onClick={() => setShowFilters(!showFilters)}
              >
                <CardTitle className="text-base flex items-center justify-between text-cream">
                  <div className="flex items-center gap-2">
                    <Settings className="w-4 h-4 text-brass" />
                    <span>Filter Cocktails</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {(selectedBaseSpirits.size > 0 || selectedFlavors.size > 0 || selectedDifficulty.size > 0 || showLowCalorieOnly) && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          clearAllFilters();
                        }}
                        className="text-brass hover:text-brass text-xs"
                      >
                        Clear All
                      </Button>
                    )}
                    <ChevronDown className={`w-4 h-4 text-brass transition-transform ${showFilters ? 'rotate-180' : ''}`} />
                  </div>
                </CardTitle>
              </CardHeader>
              {showFilters && (
                <CardContent className="space-y-4 py-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    
                    {/* Base Spirit Filter */}
                    <div>
                      <h4 className="font-medium mb-2 text-brass text-base">Base Spirit</h4>
                      <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                        {baseSpirits.map((spirit: string | undefined) => spirit ? (
                          <label key={spirit} className="flex items-center space-x-2 cursor-pointer group">
                            <div className="relative">
                              <input
                                type="checkbox"
                                checked={selectedBaseSpirits.has(spirit)}
                                onChange={() => toggleBaseSpirit(spirit)}
                                className="sr-only"
                              />
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                                selectedBaseSpirits.has(spirit) 
                                  ? 'bg-brass border-brass' 
                                  : 'border-brass bg-transparent'
                              }`}>
                                {selectedBaseSpirits.has(spirit) && (
                                  <Check className="w-3 h-3 text-hunter-green" />
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-cream">{spirit}</span>
                          </label>
                        ) : null)}
                      </div>
                    </div>

                    {/* Flavor Filter */}
                    <div>
                      <h4 className="font-medium mb-2 text-brass text-base">Flavor</h4>
                      <div className="space-y-1 max-h-32 overflow-y-auto custom-scrollbar">
                        {flavors.map((flavor: string) => (
                          <label key={flavor} className="flex items-center space-x-2 cursor-pointer group">
                            <div className="relative">
                              <input
                                type="checkbox"
                                checked={selectedFlavors.has(flavor)}
                                onChange={() => toggleFlavor(flavor)}
                                className="sr-only"
                              />
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                                selectedFlavors.has(flavor) 
                                  ? 'bg-brass border-brass' 
                                  : 'border-brass bg-transparent'
                              }`}>
                                {selectedFlavors.has(flavor) && (
                                  <Check className="w-3 h-3 text-hunter-green" />
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-cream">{flavor}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Difficulty Filter */}
                    <div>
                      <h4 className="font-medium mb-2 text-brass text-base">Difficulty</h4>
                      <div className="space-y-1">
                        {difficulties.map((difficulty: string | undefined) => difficulty ? (
                          <label key={difficulty} className="flex items-center space-x-2 cursor-pointer group">
                            <div className="relative">
                              <input
                                type="checkbox"
                                checked={selectedDifficulty.has(difficulty)}
                                onChange={() => toggleDifficulty(difficulty)}
                                className="sr-only"
                              />
                              <div className={`w-4 h-4 rounded border-2 flex items-center justify-center transition-colors ${
                                selectedDifficulty.has(difficulty) 
                                  ? 'bg-brass border-brass' 
                                  : 'border-brass bg-transparent'
                              }`}>
                                {selectedDifficulty.has(difficulty) && (
                                  <Check className="w-3 h-3 text-hunter-green" />
                                )}
                              </div>
                            </div>
                            <span className="text-sm text-cream">{difficulty}</span>
                          </label>
                        ) : null)}
                      </div>
                    </div>
                  </div>

                  {/* Low Calorie Toggle */}
                  <div className="border-t border-brass pt-3">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setShowLowCalorieOnly(!showLowCalorieOnly)}
                        className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none focus:ring-2 focus:ring-brass focus:ring-offset-2 ${
                          showLowCalorieOnly ? 'bourbon-button' : 'bg-gray-600'
                        }`}
                      >
                        <span
                          className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                            showLowCalorieOnly ? 'translate-x-6' : 'translate-x-1'
                          }`}
                        />
                      </button>
                      <span className="text-sm text-cream font-medium">Low calorie cocktails</span>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
            
            {/* Exact Matches */}
            {filterCocktails(cocktails.exactMatches).length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-brass mb-4">Exact Matches ({filterCocktails(cocktails.exactMatches).length})</h2>
                <p className="text-muted mb-4">Classic recipes you can make right now with your ingredients</p>
                <div className="grid gap-4">
                  {filterCocktails(cocktails.exactMatches).map((cocktail, index) => {
                    const recipeId = `exact-${cocktail.name}-${index}`;
                    const isExpanded = expandedRecipes[recipeId];
                    
                    return (
                      <Card key={index} className="stock-card">
                        <CardHeader 
                          className="cursor-pointer hover:bg-brass-10 transition-colors py-3"
                          onClick={() => toggleRecipe(recipeId)}
                        >
                          <CardTitle className="text-base flex items-center justify-between text-cream">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{cocktail.name}</span>
                              <div className="flex items-center gap-2 text-xs text-cream">
                                {cocktail.base_spirit && (
                                  <>
                                    <span className="bg-brass-20 text-brass px-2 py-1 rounded-full font-medium">
                                      {cocktail.base_spirit}
                                    </span>
                                    <span className="text-brass">|</span>
                                  </>
                                )}
                                {cocktail.flavor_palette && (
                                  <>
                                    <span className="bg-burgundy-20 text-burgundy px-2 py-1 rounded-full font-medium">
                                      {cocktail.flavor_palette.split(';')[0].trim()}
                                    </span>
                                    <span className="text-brass">|</span>
                                  </>
                                )}
                                {cocktail.complexity && (
                                  <>
                                    <span className="bg-cream-20 text-hunter-green px-2 py-1 rounded-full font-medium">
                                      {cocktail.complexity}
                                    </span>
                                    {cocktail.low_calorie === "Yes" && <span className="text-brass">|</span>}
                                  </>
                                )}
                                {cocktail.low_calorie === "Yes" && (
                                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                                    Low Cal
                                  </span>
                                )}
                              </div>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="w-5 h-5 text-brass" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-brass" />
                            )}
                          </CardTitle>
                        </CardHeader>
                        {isExpanded && (
                          <CardContent className="space-y-3 py-3">
                            {cocktail.glassRinse && (
                              <div>
                                <h4 className="font-medium mb-1 text-brass">Glass Preparation:</h4>
                                <p className="text-sm text-cream bg-brass-10 p-2 rounded">
                                  Rinse glass with {cocktail.glassRinse} before pouring
                                </p>
                              </div>
                            )}
                            <div>
                              <h4 className="font-medium mb-1 text-cream">Ingredients:</h4>
                              <ul className="text-sm space-y-1 text-cream">
                                {cocktail.ingredients.map((ing: any, i: number) => (
                                  <li key={i}>
                                    {ing.amount} {ing.unit} {ing.ingredient}
                                  </li>
                                ))}
                                {cocktail.garnish && (
                                  <li className="text-brass font-medium">
                                    Garnish: {cocktail.garnish}
                                  </li>
                                )}
                              </ul>
                            </div>
                            <div>
                              <h4 className="font-medium mb-2 text-cream">Instructions:</h4>
                              <ol className="text-sm space-y-1 list-decimal list-inside text-cream">
                                {cocktail.instructions.map((step: string, i: number) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ol>
                            </div>
                            {cocktail.glassware && (
                              <p className="text-sm text-muted">Serve in: {cocktail.glassware}</p>
                            )}
                            {cocktail.notes && (
                              <p className="text-sm italic text-muted">{cocktail.notes}</p>
                            )}
                          </CardContent>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Creative Twists */}
            {filterCocktails(cocktails.twists).length > 0 && (
              <div>
                <h2 className="text-2xl font-bold text-brass mb-4">Creative Twists ({filterCocktails(cocktails.twists).length})</h2>
                <p className="text-muted mb-4">AI-generated variations and creative interpretations</p>
                <div className="grid gap-4">
                  {filterCocktails(cocktails.twists).map((cocktail, index) => {
                    const recipeId = `twist-${cocktail.name}-${index}`;
                    const isExpanded = expandedRecipes[recipeId];
                    
                    return (
                      <Card key={index} className="stock-card">
                        <CardHeader 
                          className="cursor-pointer hover:bg-brass-10 transition-colors py-3"
                          onClick={() => toggleRecipe(recipeId)}
                        >
                          <CardTitle className="text-base flex items-center justify-between text-cream">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span>{cocktail.name}</span>
                              <div className="flex items-center gap-2 text-xs text-cream">
                                {cocktail.base_spirit && (
                                  <>
                                    <span className="bg-brass-20 text-brass px-2 py-1 rounded-full font-medium">
                                      {cocktail.base_spirit}
                                    </span>
                                    <span className="text-brass">|</span>
                                  </>
                                )}
                                {cocktail.flavor_palette && (
                                  <>
                                    <span className="bg-burgundy-20 text-burgundy px-2 py-1 rounded-full font-medium">
                                      {cocktail.flavor_palette.split(';')[0].trim()}
                                    </span>
                                    <span className="text-brass">|</span>
                                  </>
                                )}
                                {cocktail.complexity && (
                                  <>
                                    <span className="bg-cream-20 text-hunter-green px-2 py-1 rounded-full font-medium">
                                      {cocktail.complexity}
                                    </span>
                                    {cocktail.low_calorie === "Yes" && <span className="text-brass">|</span>}
                                  </>
                                )}
                                {cocktail.low_calorie === "Yes" && (
                                  <span className="bg-green-100 text-green-800 px-2 py-1 rounded-full font-medium">
                                    Low Cal
                                  </span>
                                )}
                              </div>
                            </div>
                            {isExpanded ? (
                              <ChevronUp className="w-5 h-5 text-brass" />
                            ) : (
                              <ChevronDown className="w-5 h-5 text-brass" />
                            )}
                          </CardTitle>
                        </CardHeader>
                        {isExpanded && (
                          <CardContent className="space-y-3 py-3">
                            {cocktail.glassRinse && (
                              <div>
                                <h4 className="font-medium mb-1 text-brass">Glass Preparation:</h4>
                                <p className="text-sm text-cream bg-brass-10 p-2 rounded">
                                  Rinse glass with {cocktail.glassRinse} before pouring
                                </p>
                              </div>
                            )}
                            <div>
                              <h4 className="font-medium mb-1 text-cream">Ingredients:</h4>
                              <ul className="text-sm space-y-1 text-cream">
                                {cocktail.ingredients.map((ing: any, i: number) => (
                                  <li key={i}>
                                    {ing.amount} {ing.unit} {ing.ingredient}
                                  </li>
                                ))}
                                {cocktail.garnish && (
                                  <li className="text-brass font-medium">
                                    Garnish: {cocktail.garnish}
                                  </li>
                                )}
                              </ul>
                            </div>
                            <div>
                              <h4 className="font-medium mb-2 text-cream">Instructions:</h4>
                              <ol className="text-sm space-y-1 list-decimal list-inside text-cream">
                                {cocktail.instructions.map((step: string, i: number) => (
                                  <li key={i}>{step}</li>
                                ))}
                              </ol>
                            </div>
                            {cocktail.glassware && (
                              <p className="text-sm text-muted">Serve in: {cocktail.glassware}</p>
                            )}
                            {cocktail.notes && (
                              <div className="bg-brass-25 p-3 rounded-lg">
                                <p className="text-sm text-brass font-medium">The Twist:</p>
                                <p className="text-sm text-cream">{cocktail.notes}</p>
                              </div>
                            )}
                          </CardContent>
                        )}
                      </Card>
                    );
                  })}
                </div>
              </div>
            )}

            {/* No Results */}
            {cocktails.exactMatches.length === 0 && cocktails.twists.length === 0 && (
              <div className="text-center py-12">
                <p className="text-cream text-lg">No cocktails found with your current ingredients.</p>
                <p className="text-muted text-sm mt-2">Try adding more ingredients to discover new recipes!</p>
              </div>
            )}

          </div>
        </main>

        {/* Footer */}
        <footer className="py-6">
          <div className="max-w-4xl mx-auto px-6">
            <div className="text-center">
              <BuyUsACocktailButton variant="footer" />
            </div>
          </div>
        </footer>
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
