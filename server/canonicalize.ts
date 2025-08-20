import { readFileSync } from "fs";
import { join } from "path";

/** Load alias map once */
const aliasPath = join(process.cwd(), "attached_assets", "ingredient_aliases.json");
const raw = readFileSync(aliasPath, "utf-8");
const ALIASES: Record<string, string> = JSON.parse(raw);

/** Normalize a single name to a canonical token */
export function normalizeName(name: string): string {
  const key = (name || "").trim().toLowerCase();
  return ALIASES[key] || key;
}

/** Normalize an array (or Set) of names to canonical tokens */
export function normalizeInventory(input: string[] | Set<string>): Set<string> {
  const out = new Set<string>();
  const items = Array.isArray(input) ? input : Array.from(input);
  for (const n of items) out.add(normalizeName(n));
  return out;
}

/** Build reverse lookup: canonical -> all synonyms (including the canonical itself) */
const CANON_TO_SYNONYMS: Map<string, Set<string>> = (() => {
  const m = new Map<string, Set<string>>();
  // ensure canonical keys exist
  Object.values(ALIASES).forEach(c => { if (!m.has(c)) m.set(c, new Set([c])); });
  // fold synonyms
  Object.entries(ALIASES).forEach(([k, v]) => {
    const canon = v;
    if (!m.has(canon)) m.set(canon, new Set([canon]));
    m.get(canon)!.add(k);
    m.get(canon)!.add(canon);
  });
  return m;
})();

/**
 * Determine if the user's inventory satisfies a required ingredient name,
 * using synonym/canonical matching.
 *
 * - requiredName is normalized to a canonical token
 * - inventory is expected to already be normalized (use normalizeInventory)
 * - returns true if any inventory token belongs to the same canonical group
 */
export function hasIngredient(requiredName: string, normalizedInventory: Set<string>): boolean {
  const reqCanon = normalizeName(requiredName);
  const group = CANON_TO_SYNONYMS.get(reqCanon);
  if (!group) return normalizedInventory.has(reqCanon);
  // If inventory contains the canonical or any synonym that's normalized to same canonical
  // then normalizedInventory will contain reqCanon itself. So just check reqCanon.
  return normalizedInventory.has(reqCanon);
}