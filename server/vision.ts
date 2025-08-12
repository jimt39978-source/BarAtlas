// server/vision.ts
import type { Request, Response } from "express";
import OpenAI from "openai";
import type { VisionResponse } from "@shared/schema";
import path from "path";
import fs from "fs";

import multer from "multer";
import { VISION_AUTO_SELECT_CONFIDENCE, VISION_MAX_FILES, VISION_MAX_FILE_SIZE } from "./config";

const upload = multer({ limits: { fileSize: VISION_MAX_FILE_SIZE } });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

// Load and cache allowed names from your CSV once
function getAllowedIngredients(app: any): string[] {
  if (app.locals.allowedIngredients?.length) return app.locals.allowedIngredients;

  const csvPath = path.resolve(process.cwd(), "attached_assets/bar_inventory_catalog_1754940249400.csv");
  const raw = fs.readFileSync(csvPath, "utf-8");
  const lines = raw.split(/\r?\n/).filter(Boolean);

  // Expect header with "item" in the last column; keep just the item names.
  // If your CSV is different, replace this with your existing CSV loader.
  const items = Array.from(new Set(
    lines.slice(1).map(l => l.split(",").slice(-1)[0].trim()).filter(Boolean)
  ));

  app.locals.allowedIngredients = items;
  return items;
}

export const parseBarHandler = [
  upload.array("files", VISION_MAX_FILES),
  async (req: Request, res: Response) => {
    try {
      const files = (req as any).files || [];
      if (!files.length) return res.status(400).json({ error: "Please upload 1–2 photos" });

      const allowed = getAllowedIngredients(req.app);
      const allowedList = `[ ${allowed.map(n => JSON.stringify(n)).join(", ")} ]`;

      const system = `
You are an expert bar-shelf recognizer. Return ONLY valid JSON.
You will receive 1–2 bar photos and a list of allowed ingredient names.
Map bottles/cans to the allowed names (prefer categories over brands, e.g., "Bombay Sapphire" → "London Dry Gin").
If unsure, provide candidates with confidence. Ignore glassware/tools/clutter. Do not infer items that are not visible.
`.trim();

      const userText = `
Allowed ingredients (choose only from these exact names):
${allowedList}

Return ONLY this JSON:
{
  "detected": [
    { "name": "String from allowed list", "confidence": 0.0, "brand_hint": "optional", "source_image": 0 }
  ],
  "uncertain": [
    { "label_text": "short OCR/visual hint", "candidates": [ { "name":"String", "confidence": 0.0 } ], "source_image": 0 }
  ],
  "unrecognized_labels": ["strings"]
}
Notes:
- Confidence 0..1.
- If two similar items appear (e.g., two gins), list both separately.
- If a label is partly blocked, include it under "uncertain" with candidates.
`.trim();

      const messages: any[] = [
        { role: "system", content: system },
        { role: "user", content: [{ type: "text", text: userText }] }
      ];

      files.slice(0, 2).forEach((f: any, idx: number) => {
        const b64 = f.buffer.toString("base64");
        messages[1].content.push({
          type: "image_url",
          image_url: { url: `data:${f.mimetype};base64,${b64}` }
        });
      });

      const resp = await openai.chat.completions.create({
        model: "gpt-4o",
        response_format: { type: "json_object" },
        temperature: 0.0,         // accuracy over creativity
        max_tokens: 1200,
        messages
      });

      const raw = resp.choices[0].message.content || "{}";
      const json = JSON.parse(raw);

      // Sanity: keep names in allowed list
      const allowedSet = new Set(allowed);
      const originalDetected = json.detected || [];
      json.detected = originalDetected.filter((d: any) => allowedSet.has(d.name));
      json.uncertain = json.uncertain || [];
      json.unrecognized_labels = json.unrecognized_labels || [];

      // Log detection results for debugging
      console.log(`🔍 Vision Analysis Results:`);
      console.log(`  ✅ Detected (${json.detected.length}):`, json.detected.map((d: any) => `${d.name} (${Math.round(d.confidence * 100)}%)`));
      console.log(`  ❓ Uncertain (${json.uncertain.length}):`, json.uncertain.map((u: any) => u.label_text));
      console.log(`  ❌ Unrecognized (${json.unrecognized_labels.length}):`, json.unrecognized_labels);
      
      const lowConfidenceItems = json.detected.filter((d: any) => d.confidence < 0.5);
      if (lowConfidenceItems.length > 0) {
        console.log(`  ⚠️  Low confidence items (<50%):`, lowConfidenceItems.map((d: any) => `${d.name} (${Math.round(d.confidence * 100)}%)`));
      }

      return res.json(json);
    } catch (e: any) {
      console.error("Vision parse error:", e);
      return res.status(500).json({ error: "Vision parsing failed" });
    }
  }
];