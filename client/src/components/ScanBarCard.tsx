import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ScanDialog } from "@/components/ScanDialog";

type Props = {
  onScanComplete?: () => void;
};

export function ScanBarCard({ onScanComplete }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Card className="p-4 flex flex-col justify-between stock-card">
        <div>
          <h3 className="text-lg font-semibold">Scan My Bar (beta)</h3>
          <p className="text-sm text-muted-foreground mt-1">
            Take <b>2 photos</b> from slightly different angles in good light. We'll detect bottles and pre-fill your bar.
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