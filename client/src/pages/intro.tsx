import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Camera, Search, Sparkles, CheckSquare, Trophy } from "lucide-react";

export function IntroPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-forest-hunter to-forest-dark">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl md:text-4xl font-bold text-cream mb-3">
            How Does Bar Atlas Work?
          </h1>
          <p className="text-base text-brass max-w-xl mx-auto">
            Transform your home bar into a professional mixology experience in three simple steps
          </p>
        </div>

        {/* 3 Steps Process */}
        <div className="grid md:grid-cols-3 gap-6 mb-10">
          {/* Step 1 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-3">
              <div className="w-12 h-12 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <div className="text-lg font-bold text-brass">1</div>
              </div>
              <CardTitle className="text-lg text-cream">Setup Your Bar</CardTitle>
            </CardHeader>
            <CardContent className="text-center px-4 pb-4">
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-3 mb-3">
                  <div className="flex flex-col items-center">
                    <Camera className="w-6 h-6 text-brass mb-1" />
                    <span className="text-xs text-cream">Scan</span>
                  </div>
                  <div className="text-brass text-sm">or</div>
                  <div className="flex flex-col items-center">
                    <Search className="w-6 h-6 text-brass mb-1" />
                    <span className="text-xs text-cream">Search</span>
                  </div>
                </div>
                <p className="text-brass text-xs leading-tight">
                  Smart camera scanning or manual search from 150+ ingredients
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Step 2 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-3">
              <div className="w-12 h-12 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <div className="text-lg font-bold text-brass">2</div>
              </div>
              <CardTitle className="text-lg text-cream">Choose Ingredients</CardTitle>
            </CardHeader>
            <CardContent className="text-center px-4 pb-4">
              <div className="space-y-3">
                <CheckSquare className="w-8 h-8 text-brass mx-auto" />
                <p className="text-brass text-xs leading-tight">
                  Build your personal inventory by selecting spirits, liqueurs, and mixers
                </p>
              </div>
            </CardContent>
          </Card>

          {/* Step 3 */}
          <Card className="stock-card border-brass/20">
            <CardHeader className="text-center pb-3">
              <div className="w-12 h-12 bg-brass/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <div className="text-lg font-bold text-brass">3</div>
              </div>
              <CardTitle className="text-lg text-cream">Generate Cocktails</CardTitle>
            </CardHeader>
            <CardContent className="text-center px-4 pb-4">
              <div className="space-y-3">
                <div className="flex items-center justify-center gap-2 mb-3">
                  <div className="flex flex-col items-center">
                    <Trophy className="w-6 h-6 text-brass mb-1" />
                    <span className="text-xs text-cream">Classic</span>
                  </div>
                  <div className="text-brass text-sm">+</div>
                  <div className="flex flex-col items-center">
                    <Sparkles className="w-6 h-6 text-brass mb-1" />
                    <span className="text-xs text-cream">AI Twists</span>
                  </div>
                </div>
                <p className="text-brass text-xs leading-tight">
                  67 classic cocktails plus creative AI variations based on your inventory
                </p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* USPs Section */}
        <div className="bg-burgundy/10 border border-burgundy/20 rounded-lg p-6 mb-8">
          <h2 className="text-xl font-bold text-cream text-center mb-6">
            Why Choose Bar Atlas?
          </h2>
          <div className="grid md:grid-cols-2 gap-4">
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Smart Ingredient Recognition</h3>
                <p className="text-cream text-xs">Advanced camera scanning identifies bottles instantly</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Dual Recipe System</h3>
                <p className="text-cream text-xs">Classic proven recipes plus AI-powered variations</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Personalized Experience</h3>
                <p className="text-cream text-xs">Recommendations based on your exact inventory</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Professional Quality</h3>
                <p className="text-cream text-xs">Detailed instructions with precise measurements</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Always Growing</h3>
                <p className="text-cream text-xs">Continuously expanding ingredient and recipe library</p>
              </div>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 bg-brass rounded-full mt-1.5 flex-shrink-0"></div>
              <div>
                <h3 className="text-brass font-semibold text-sm mb-0.5">Zero Waste</h3>
                <p className="text-cream text-xs">Only suggests cocktails you can actually make</p>
              </div>
            </div>
          </div>
        </div>

        {/* CTA */}
        <div className="text-center">
          <Button 
            className="bg-brass text-burgundy hover:bg-brass/90 px-6 py-2 text-base font-semibold"
            data-testid="button-get-started"
          >
            Start Building Your Bar
          </Button>
        </div>
      </div>
    </div>
  );
}