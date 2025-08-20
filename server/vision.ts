// server/vision.ts
import type { Request, Response } from "express";
import OpenAI from "openai";
import type { VisionResponse } from "@shared/schema";
import path from "path";
import fs from "fs";

import multer from "multer";
import { VISION_AUTO_SELECT_CONFIDENCE, VISION_MAX_FILES, VISION_MAX_FILE_SIZE } from "./config";
import { openaiDisambiguateUncertain, openaiClassifyUnknowns } from "./openai";

const upload = multer({ limits: { fileSize: VISION_MAX_FILE_SIZE } });
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY! });

// Load and cache allowed names from your CSV once
function getAllowedIngredients(app: any): string[] {
  if (app.locals.allowedIngredients?.length) return app.locals.allowedIngredients;

  const csvPath = path.resolve(process.cwd(), "attached_assets/bar_inventory_catalog_1755713242167.csv");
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

      // keep only allowed names (already in your code)
      const allowedSet = new Set(allowed);
      json.detected = (json.detected || []).filter((d: any) => allowedSet.has(d.name));
      json.uncertain = json.uncertain || [];
      json.unrecognized_labels = json.unrecognized_labels || [];

      // Log initial detection results for debugging
      console.log(`🔍 Initial Vision Analysis Results:`);
      console.log(`  ✅ Detected (${json.detected.length}):`, json.detected.map((d: any) => `${d.name} (${Math.round(d.confidence * 100)}%)`));
      console.log(`  ❓ Uncertain (${json.uncertain.length}):`, json.uncertain.map((u: any) => u.label_text));
      console.log(`  ❌ Unrecognized (${json.unrecognized_labels.length}):`, json.unrecognized_labels);

      // ---- NEW: Disambiguate "uncertain" items using text-only call ----
      let resolvedFromUncertain: { name: string; confidence: number; brand_hint?: string }[] = [];
      if (json.uncertain.length) {
        try {
          console.log(`🤖 Attempting to disambiguate ${json.uncertain.length} uncertain items...`);
          const disambig = await openaiDisambiguateUncertain(
            allowed,
            json.uncertain.map((u: any) => ({
              label_text: u.label_text,
              candidates: (u.candidates || []).map((c: any) => ({ name: c.name, confidence: c.confidence ?? 0 }))
            }))
          );
          // any "chosen" we accept as a detected item with conservative confidence 0.8 (or the candidate's max if present)
          for (const r of disambig.resolved || []) {
            const bestCand = (json.uncertain.find((u: any) => u.label_text === r.label_text)?.candidates || [])
              .find((c: any) => c.name === r.chosen);
            const conf = bestCand?.confidence ?? 0.8;
            resolvedFromUncertain.push({ name: r.chosen, confidence: conf });
            console.log(`  ✅ Resolved "${r.label_text}" → "${r.chosen}" (${Math.round(conf * 100)}%)`);
          }
        } catch (e) {
          console.warn("Uncertain disambiguation failed:", e);
        }
      }

      // ---- NEW: Classify unknown labels into allowed names ----
      let additions: { name: string; confidence: number; note?: string }[] = [];
      if (json.unrecognized_labels.length) {
        try {
          console.log(`🤖 Attempting to classify ${json.unrecognized_labels.length} unknown labels...`);
          const classified = await openaiClassifyUnknowns(allowed, json.unrecognized_labels);
          for (const a of classified.additions || []) {
            if (allowedSet.has(a.mapped_to)) {
              additions.push({ name: a.mapped_to, confidence: a.confidence ?? 0.7, note: a.note });
              console.log(`  ✅ Classified "${a.label}" → "${a.mapped_to}" (${Math.round((a.confidence ?? 0.7) * 100)}%)`);
            }
          }
        } catch (e) {
          console.warn("Unknown classification failed:", e);
        }
      }

      // Merge everything for the client review UI
      const mergedDetected = [
        ...json.detected,
        ...resolvedFromUncertain.map(d => ({ name: d.name, confidence: d.confidence })),
        ...additions.map(a => ({ name: a.name, confidence: a.confidence, brand_hint: a.note }))
      ];

      // Optional: dedupe by name, keep max confidence
      const dedup = new Map<string, any>();
      for (const item of mergedDetected) {
        const prev = dedup.get(item.name);
        if (!prev || (item.confidence ?? 0) > (prev.confidence ?? 0)) dedup.set(item.name, item);
      }

      // Rebuild final payload
      const finalDetected = Array.from(dedup.values());

      // Log final results
      console.log(`🎯 Final Enhanced Results:`);
      console.log(`  ✅ Total Detected (${finalDetected.length}):`, finalDetected.map((d: any) => `${d.name} (${Math.round(d.confidence * 100)}%)`));
      
      const autoSelected = finalDetected.filter((d: any) => d.confidence >= VISION_AUTO_SELECT_CONFIDENCE);
      console.log(`  🚀 Auto-selected (≥${Math.round(VISION_AUTO_SELECT_CONFIDENCE * 100)}%): ${autoSelected.length} items`);

      // Auto-select threshold comes from config
      return res.json({
        detected: finalDetected,
        uncertain: [], // we attempted to resolve these
        unrecognized_labels: json.unrecognized_labels, // keep for transparency
        autoSelectThreshold: VISION_AUTO_SELECT_CONFIDENCE
      });
    } catch (e: any) {
      console.error("Vision parse error:", e);
      return res.status(500).json({ error: "Vision parsing failed" });
    }
  }
];