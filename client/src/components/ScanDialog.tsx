import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { visionResponseZ, type VisionResponse } from "@shared/schema";

type Props = { 
  open: boolean; 
  onOpenChange: (v: boolean) => void;
  onScanComplete?: () => void;
};

export function ScanDialog({ open, onOpenChange, onScanComplete }: Props) {
  const [files, setFiles] = useState<File[]>([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<VisionResponse | null>(null);
  const [selected, setSelected] = useState<Record<string, boolean>>({});
  const [autoSelectThreshold, setAutoSelectThreshold] = useState(0.9);
  const { toast } = useToast();

  // Fetch vision configuration on component mount
  useEffect(() => {
    fetch("/api/vision/config")
      .then(r => r.json())
      .then(config => setAutoSelectThreshold(config.autoSelectConfidence))
      .catch(() => {}); // Keep default 0.9 on error
  }, []);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picks = Array.from(e.target.files || []).slice(0, 2);
    setFiles(picks);
    setResult(null);
    setSelected({});
  };

  const analyze = async () => {
    if (!files.length) {
      toast({ title: "Add 2 photos", description: "Two angles improves accuracy", variant: "destructive" });
      return;
    }
    setLoading(true);
    try {
      const form = new FormData();
      files.forEach(f => form.append("files", f));
      const r = await fetch("/api/vision/parse-bar", { method: "POST", body: form });
      const j = await r.json();
      const parsed = visionResponseZ.parse(j);
      setResult(parsed);

      // Precheck items above threshold
      const pre: Record<string, boolean> = {};
      parsed.detected.forEach(d => { if (d.confidence >= autoSelectThreshold) pre[d.name] = true; });
      setSelected(pre);
    } catch (e: any) {
      toast({ title: "Scan failed", description: e?.message || "Try again or use manual setup", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const submitToInventory = async () => {
    if (!result) return;
    const chosen = Object.entries(selected).filter(([,v]) => v).map(([k]) => k);
    if (!chosen.length) {
      toast({ title: "No items selected", variant: "destructive" });
      return;
    }
    const sessionId = localStorage.getItem("sessionId") || "dev";
    const payload = { ingredients: chosen };

    const resp = await fetch(`/api/bar-inventory/${sessionId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    if (resp.ok) {
      toast({ title: "Bar updated", description: `Added ${chosen.length} items` });
      onOpenChange(false);
      // Notify parent to navigate to bar inventory
      onScanComplete?.();
    } else {
      toast({ title: "Could not update bar", variant: "destructive" });
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
      <Card className="w-full max-w-2xl p-4 bg-background">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-xl font-semibold">Scan your bar</h3>
            <p className="text-sm text-muted-foreground">
              Take <b>2 photos</b> from slightly different angles, in good light, straight-on.
            </p>
          </div>
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Close</Button>
        </div>

        {/* Upload */}
        <div className="mt-4 space-y-2">
          <input
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={onFileChange}
          />
          <p className="text-xs text-muted-foreground">Tip: one wide shelf + one close label shot.</p>
          <Button disabled={loading || files.length === 0} onClick={analyze}>
            {loading ? "Analyzing…" : "Analyze Photos"}
          </Button>
        </div>

        {/* Results */}
        {result && (
          <div className="mt-6 space-y-6">
            {/* Detected */}
            <div>
              <h4 className="font-semibold">Detected</h4>
              <div className="mt-2 space-y-2">
                {result.detected.map((d, idx) => (
                  <label key={idx} className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={!!selected[d.name]}
                      onChange={(e) => setSelected(s => ({ ...s, [d.name]: e.target.checked }))}
                    />
                    <span className="flex-1">{d.name}</span>
                    <span className="text-xs text-muted-foreground">
                      conf {Math.round(d.confidence*100)}% {d.brand_hint ? `• ${d.brand_hint}` : ""}
                    </span>
                  </label>
                ))}
                {result.detected.length === 0 && <p className="text-sm text-muted-foreground">No certain items detected.</p>}
              </div>
            </div>

            {/* Uncertain */}
            {result.uncertain.length > 0 && (
              <div>
                <h4 className="font-semibold">Uncertain (pick one if applicable)</h4>
                <div className="mt-2 space-y-3">
                  {result.uncertain.map((u, i) => (
                    <div key={i} className="rounded border p-2">
                      <div className="text-sm text-muted-foreground mb-1">{u.label_text}</div>
                      <div className="flex flex-wrap gap-2">
                        {u.candidates.map((c, j) => (
                          <Button
                            key={j}
                            size="sm"
                            variant={selected[c.name] ? "default" : "secondary"}
                            onClick={() => setSelected(s => ({ ...s, [c.name]: !s[c.name] }))}
                          >
                            {c.name} ({Math.round(c.confidence*100)}%)
                          </Button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Submit */}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setSelected({})}>Clear</Button>
              <Button onClick={submitToInventory}>Add selected to my bar</Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
}