import { Martini } from "lucide-react";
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
        className={`text-brass hover:text-cream hover:bg-burgundy/20 text-base transition-colors ${className}`}
        data-testid="button-buy-cocktail-footer"
      >
        <Martini className="w-5 h-5 mr-2" />
        Buy us a cocktail
      </Button>
    );
  }

  return (
    <Button
      onClick={handleClick}
      variant="ghost"
      size="sm"
      className={`text-brass hover:text-cream hover:bg-burgundy/20 p-2 transition-colors ${className}`}
      title="Buy us a cocktail"
      data-testid="button-buy-cocktail-header"
    >
      <Martini className="w-5 h-5" />
    </Button>
  );
}