import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Search, Sparkles, BarChart, Clock, Trophy } from "lucide-react";

export function IntroPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-forest-hunter to-forest-dark">
      <div className="container mx-auto px-6 py-12">
        {/* Header */}
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-cream mb-4">
            How Does Bar Atlas Work?
          </h1>
          <p className="text-lg text-brass max-w-2xl mx-auto">
            Your personal cocktail companion that transforms your home bar into a professional mixology experience
          </p>
        </div>

        {/* 3 Steps Process */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          {/* Step 1 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-4">
              <div className="w-16 h-16 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="text-2xl font-bold text-brass">1</div>
              </div>
              <CardTitle className="text-xl text-cream">Setup Your Bar</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-4 mb-4">
                  <div className="flex flex-col items-center">
                    <Camera className="w-8 h-8 text-brass mb-2" />
                    <span className="text-sm text-cream">Scan Bottles</span>
                  </div>
                  <div className="text-brass text-lg">or</div>
                  <div className="flex flex-col items-center">
                    <Search className="w-8 h-8 text-brass mb-2" />
                    <span className="text-sm text-cream">Manual Search</span>
                  </div>
                </div>
                <p className="text-brass text-sm">
                  Use our smart camera to scan your bottles or manually search from our library of 150+ ingredients
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Step 2 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-4">
              <div className="w-16 h-16 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="text-2xl font-bold text-brass">2</div>
              </div>
              <CardTitle className="text-xl text-cream">Choose Ingredients</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <div className="space-y-4">
                <BarChart className="w-12 h-12 text-brass mx-auto" />
                <p className="text-brass text-sm">
                  Build your personal bar inventory by selecting all the spirits, liqueurs, and mixers you have available
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Step 3 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-4">
              <div className="w-16 h-16 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-4">
                <div className="text-2xl font-bold text-brass">3</div>
              </div>
              <CardTitle className="text-xl text-cream">Generate Cocktails</CardTitle>
            </CardHeader>
            <CardContent className="text-center">
              <div className="space-y-4">
                <div className="flex items-center justify-center gap-4 mb-4">
                  <div className="flex flex-col items-center">
                    <Trophy className="w-8 h-8 text-brass mb-2" />
                    <span className="text-sm text-cream">Classic Recipes</span>
                  </div>
                  <div className="text-brass text-lg">+</div>
                  <div className="flex flex-col items-center">
                    <Sparkles className="w-8 h-8 text-brass mb-2" />
                    <span className="text-sm text-cream">AI Twists</span>
                  </div>
                </div>
                <p className="text-brass text-sm">
                  Get exact matches from our curated library of 67 classic cocktails plus creative AI-generated variations
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* USPs Section */}
        <div className="bg-burgundy/10 border border-burgundy/20 rounded-lg p-8 mb-12">
          <h2 className="text-2xl font-bold text-cream text-center mb-8">
            Why Choose Bar Atlas?
          </h2>
          <div className="grid md:grid-cols-2 gap-6">
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Smart Ingredient Recognition</h3>
                <p className="text-cream text-sm">Advanced camera scanning technology identifies your bottles instantly</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Dual Recipe System</h3>
                <p className="text-cream text-sm">Classic proven recipes + AI-powered creative variations</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Personalized Experience</h3>
                <p className="text-cream text-sm">Recommendations based on your exact bar inventory</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Professional Quality</h3>
                <p className="text-cream text-sm">Detailed instructions with precise measurements and techniques</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Always Growing</h3>
                <p className="text-cream text-sm">Continuously expanding library of ingredients and recipes</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="w-2 h-2 bg-brass rounded-full mt-2 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold mb-1">Zero Waste</h3>
                <p className="text-cream text-sm">Only suggests cocktails you can actually make with what you have</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <Button 
            className="bg-brass text-burgundy hover:bg-brass/90 px-8 py-3 text-lg font-semibold"
            data-testid="button-get-started"
          >
            Start Building Your Bar
          </Button>
        </div>
      </div>
    </div>
  );
}