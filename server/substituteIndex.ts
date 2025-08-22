import fs from 'fs';
import path from 'path';

export interface SubstituteEntry {
  using: string;
  confidence: number;
  note: string;
  context: string;
}

export interface SubstituteIndex {
  [ingredient: string]: SubstituteEntry[];
}

class SubstituteIndexManager {
  private indexPath: string;
  private index: SubstituteIndex;
  private lastModified: number = 0;

  constructor() {
    this.indexPath = path.join(process.cwd(), 'attached_assets', 'substitute_index_1755876898756.json');
    this.index = {};
    this.loadIndex();
  }

  private loadIndex(): void {
    try {
      if (fs.existsSync(this.indexPath)) {
        const stats = fs.statSync(this.indexPath);
        if (stats.mtime.getTime() > this.lastModified) {
          const data = fs.readFileSync(this.indexPath, 'utf8');
          this.index = JSON.parse(data);
          this.lastModified = stats.mtime.getTime();
          console.log(`📋 Loaded substitute index with ${Object.keys(this.index).length} ingredients`);
        }
      }
    } catch (error) {
      console.error('❌ Failed to load substitute index:', error);
      this.index = {};
    }
  }

  private saveIndex(): void {
    try {
      fs.writeFileSync(this.indexPath, JSON.stringify(this.index, null, 2));
      this.lastModified = Date.now();
      console.log(`💾 Updated substitute index with ${Object.keys(this.index).length} ingredients`);
    } catch (error) {
      console.error('❌ Failed to save substitute index:', error);
    }
  }

  /**
   * Find substitute for ingredient from index
   * Returns substitute with confidence ≥ 0.8 that user has in inventory
   */
  findSubstitute(ingredient: string, userInventory: Set<string>): SubstituteEntry | null {
    this.loadIndex(); // Reload in case file was updated
    
    const entries = this.index[ingredient];
    if (!entries) return null;

    // Find highest confidence substitute that user has in inventory
    const validSubs = entries
      .filter(entry => entry.confidence >= 0.8 && userInventory.has(entry.using))
      .sort((a, b) => b.confidence - a.confidence);

    return validSubs[0] || null;
  }

  /**
   * Add new substitute learned from API call to index
   */
  addSubstitute(ingredient: string, substitute: SubstituteEntry): void {
    // Only add if confidence is high enough
    if (substitute.confidence < 0.8) return;

    this.loadIndex(); // Reload in case file was updated

    if (!this.index[ingredient]) {
      this.index[ingredient] = [];
    }

    // Check if this substitution already exists
    const exists = this.index[ingredient].some(entry => 
      entry.using === substitute.using
    );

    if (!exists) {
      this.index[ingredient].push(substitute);
      console.log(`📝 Added to substitute index: ${ingredient} → ${substitute.using} (${substitute.confidence})`);
      this.saveIndex();
    }
  }

  /**
   * Get statistics about index usage
   */
  getStats(): { totalIngredients: number; totalSubstitutes: number; highConfidenceCount: number } {
    this.loadIndex();
    
    const totalIngredients = Object.keys(this.index).length;
    let totalSubstitutes = 0;
    let highConfidenceCount = 0;

    for (const entries of Object.values(this.index)) {
      totalSubstitutes += entries.length;
      highConfidenceCount += entries.filter(e => e.confidence >= 0.8).length;
    }

    return { totalIngredients, totalSubstitutes, highConfidenceCount };
  }
}

// Singleton instance
export const substituteIndexManager = new SubstituteIndexManager();