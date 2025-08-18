import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScanDialog } from "@/components/ScanDialog";
import { Camera } from "lucide-react";

type Props = {
  onScanComplete?: () => void;
};

export function ScanBarCard({ onScanComplete }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Card className="p-4 flex flex-col justify-between stock-card">
        <div>
          <h3 className="text-lg font-semibold flex items-center">
            <Camera className="w-5 h-5 mr-2 text-brass" />
            Scan My Bar <span className="text-xs font-normal text-muted-foreground ml-1">(beta)</span>
          </h3>
          <p className="text-sm text-muted-foreground mt-1 leading-snug">
            Take a pic of your bar and we'll try to detect bottles automatically.
          </p>
        </div>
        <div className="mt-4">
          <Button onClick={() => setOpen(true)} className="w-full bourbon-button">Scan</Button>
        </div>
      </Card>
      <ScanDialog open={open} onOpenChange={setOpen} onScanComplete={onScanComplete} />
    </>
  );
}