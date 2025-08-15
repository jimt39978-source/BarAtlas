import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Home from "@/pages/home";
import NotFound from "@/pages/not-found";

function Router() {
  return (
    <Switch>
      <Route path="/" component={Home} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <div className="min-h-dvh bg-bg text-text">
          <header className="sticky top-0 z-30 backdrop-blur bg-[rgba(15,17,21,0.6)] border-b border-border">
            <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between">
              <div className="h-display text-xl">nightcap</div>
            </div>
          </header>
          <main className="mx-auto max-w-6xl px-4 py-8">
            <Router />
          </main>
        </div>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
