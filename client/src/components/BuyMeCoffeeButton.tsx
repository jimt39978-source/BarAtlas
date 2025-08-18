import { Coffee } from "lucide-react";
import { Button } from "@/components/ui/button";

interface BuyMeCoffeeButtonProps {
  variant?: "footer" | "header";
  className?: string;
}

export function BuyMeCoffeeButton({ variant = "header", className = "" }: BuyMeCoffeeButtonProps) {
  const handleClick = () => {
    window.open("https://buymeacoffee.com/your-username", "_blank", "noopener,noreferrer");
  };

  if (variant === "footer") {
    return (
      <Button
        onClick={handleClick}
        variant="ghost"
        className={`text-brass hover:text-cream text-sm ${className}`}
        data-testid="button-buy-coffee-footer"
      >
        <Coffee className="w-4 h-4 mr-2" />
        Support the Developer
      </Button>
    );
  }

  return (
    <Button
      onClick={handleClick}
      variant="ghost"
      size="sm"
      className={`text-brass hover:text-cream p-2 ${className}`}
      title="Buy me a coffee"
      data-testid="button-buy-coffee-header"
    >
      <Coffee className="w-4 h-4" />
    </Button>
  );
}