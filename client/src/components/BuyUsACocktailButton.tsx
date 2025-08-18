import { Wine } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BuyUsACocktailButtonProps {
  variant?: "footer" | "header";
  className?: string;
}

export function BuyUsACocktailButton({ variant = "header", className = "" }: BuyUsACocktailButtonProps) {
  const handleClick = () => {
    window.open("https://buymeacoffee.com/your-username", "_blank", "noopener,noreferrer");
  };

  if (variant === "footer") {
    return (
      <Button
        onClick={handleClick}
        variant="ghost"
        className={`text-brass hover:text-cream text-sm ${className}`}
        data-testid="button-buy-cocktail-footer"
      >
        <Wine className="w-4 h-4 mr-2" />
        Buy us a cocktail
      </Button>
    );
  }

  return (
    <Button
      onClick={handleClick}
      variant="ghost"
      size="sm"
      className={`text-brass hover:text-cream p-2 ${className}`}
      title="Buy us a cocktail"
      data-testid="button-buy-cocktail-header"
    >
      <Wine className="w-4 h-4" />
    </Button>
  );
}