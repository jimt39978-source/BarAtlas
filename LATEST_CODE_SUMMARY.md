# Cocktail Recipe App - Latest Code Summary

## Project Overview
An intelligent cocktail creation app that helps users discover and craft cocktails based on their available ingredients. Built with React frontend and Express.js backend, featuring AI-powered recipe generation using OpenAI GPT-4o.

## Key Features Implemented
- **AI-powered bar photo scanning** using OpenAI Vision API
- **Hybrid cocktail generation**: Exact matches from 67-recipe library + AI creative twists
- **Intelligent ingredient management** with 150+ ingredients organized by type
- **Default pantry items** automatically added to new sessions
- **Enhanced vision processing** with 4-stage AI pipeline

## Recent Major Updates
1. **Enhanced Vision Processing Pipeline**
   - 4-stage AI processing: detection → disambiguation → classification → intelligent merging
   - Auto-selection threshold now configurable (set to 80% vs previous 90%)
   - AI-powered helpers for uncertain items and unknown brands
   - Automatic deduplication and intelligent merging

2. **Default Pantry Items Feature**
   - 11 common ingredients automatically pre-selected for every new session
   - Items: Club Soda, Tonic Water, Cola, Orange Juice, Simple Syrup, Honey Syrup, Agave Syrup, White Sugar, Sea Salt, Ice Cubes, Cold Brew Coffee

3. **UI/UX Improvements**
   - Larger + signs in Stock My Bar section for better usability
   - Post-scan workflow with guidance messages
   - Removed "Uncertain" section (now handled server-side)

## Tech Stack
- **Frontend**: React + TypeScript, Vite, shadcn/ui, Tailwind CSS, TanStack Query
- **Backend**: Express.js + TypeScript, Drizzle ORM, PostgreSQL
- **AI Integration**: OpenAI GPT-4o for recipe generation and vision processing
- **Database**: Neon Database (serverless PostgreSQL)

## Key Files Structure

### Frontend (`client/src/`)
- `pages/home.tsx` - Main homepage with bar inventory management
- `components/ScanBarCard.tsx` - Bar scanning interface
- `components/ScanDialog.tsx` - Photo upload and ingredient selection dialog
- `App.tsx` - Main app component with routing
- `lib/queryClient.ts` - TanStack Query configuration

### Backend (`server/`)
- `index.ts` - Express server entry point
- `routes.ts` - API endpoints for ingredients, bar inventory, cocktails
- `vision.ts` - OpenAI Vision API integration with 4-stage processing
- `openai.ts` - OpenAI GPT-4o integration for recipe generation
- `recipeLibrary.ts` - 67 classic cocktail recipes management
- `storage.ts` - Data persistence layer (memory + database)
- `config.ts` - Server configuration (auto-selection thresholds, etc.)

### Shared (`shared/`)
- `schema.ts` - TypeScript types and Zod schemas shared between frontend/backend

## API Endpoints

### Ingredients
- `GET /api/ingredients` - Get all ingredients
- `GET /api/ingredients/grouped` - Get ingredients grouped by type/subtype

### Bar Inventory
- `GET /api/bar-inventory/:sessionId` - Get user's bar inventory
- `POST /api/bar-inventory/:sessionId/add` - Add ingredient to bar
- `POST /api/bar-inventory/:sessionId/remove` - Remove ingredient from bar

### Vision Processing
- `POST /api/vision/analyze` - Analyze bar photo with OpenAI Vision
- `GET /api/vision/config` - Get vision processing configuration

### Cocktail Generation
- `POST /api/cocktails/generate` - Generate cocktail recommendations

## Database Schema

### Ingredients Table
```sql
CREATE TABLE ingredients (
  id SERIAL PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  type VARCHAR(100) NOT NULL,
  subtype VARCHAR(100)
);
```

### Bar Inventory Table
```sql
CREATE TABLE bar_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id VARCHAR(255) NOT NULL,
  ingredients TEXT[] NOT NULL
);
```

## Configuration

### Vision Processing (server/config.ts)
```typescript
export const visionConfig = {
  autoSelectConfidence: 0.8, // 80% threshold for auto-selection
  enableDisambiguation: true,
  enableUnknownClassification: true
};
```

### Default Pantry Items
```typescript
const defaultPantryItems = [
  "Club Soda", "Tonic Water", "Cola", "Orange Juice",
  "Simple Syrup", "Honey Syrup", "Agave Syrup", 
  "White Sugar", "Sea Salt", "Ice Cubes", "Cold Brew Coffee"
];
```

## OpenAI Integration

### Models Used
- **GPT-4o** for cocktail recipe generation and ingredient disambiguation
- **GPT-4o-vision** for bar photo analysis

### Vision Processing Pipeline
1. **Initial Detection**: Identify bottles and ingredients in photo
2. **Disambiguation**: Resolve uncertain items (e.g., "Dolin" → "Dolin Dry Vermouth")
3. **Classification**: Classify unknown brands (e.g., "Nikka" → "Japanese Whisky")
4. **Intelligent Merging**: Deduplicate and merge similar items

## Recipe Library
- **67 classic cocktail recipes** loaded from JSON
- Exact ingredient matching for proven recipes
- Fallback to AI generation for creative variations

## Session Management
- Session-based user identification (no authentication required)
- Automatic default pantry items for new sessions
- Persistent bar inventory across page reloads

## Development Setup
```bash
npm install
npm run dev  # Starts both frontend (Vite) and backend (Express)
```

## Environment Variables Required
- `OPENAI_API_KEY` - For AI-powered features
- `DATABASE_URL` - PostgreSQL connection string (Neon Database)

## Recent UI Changes
- Enhanced + button visibility in Stock My Bar section (`text-lg font-bold`)
- Applied to all ingredient categories (Spirits, Liqueurs, Bar Pantry)
- Improved overall usability and accessibility

## Next Potential Features
- User accounts and persistent bar inventories
- Recipe sharing and rating system
- Advanced filtering and search capabilities
- Mobile app development
- Integration with liquor store APIs for purchasing