# Bar Atlas - Complete Project Export

## Project Overview

Bar Atlas is a sophisticated cocktail recipe application built with React (frontend) and Express.js (backend) using TypeScript throughout. The app allows users to manage their personal bar inventory and generates cocktail recommendations using a hybrid approach: exact matches from a curated recipe library (221+ classic cocktails) and AI-generated creative twists using OpenAI GPT-4o.

## Architecture & Tech Stack

### Frontend (React + Vite)
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite with HMR
- **Routing**: Wouter (lightweight React Router alternative)
- **State Management**: TanStack Query (React Query) for server state
- **UI Library**: shadcn/ui components built on Radix UI primitives
- **Styling**: Tailwind CSS with custom bronze/brass theme
- **Forms**: React Hook Form with Zod validation

### Backend (Express.js)
- **Framework**: Express.js with TypeScript
- **Database**: PostgreSQL with Drizzle ORM
- **External APIs**: OpenAI GPT-4o for creative cocktail generation
- **Session Management**: Express sessions (no authentication required)
- **File Processing**: Multer for ingredient recognition via vision API

### Database & Storage
- **Primary DB**: Neon PostgreSQL (serverless)
- **ORM**: Drizzle with type-safe schema
- **Storage Strategy**: Dual implementation (memory + database)
- **Migrations**: Drizzle Kit with schema pushing

## Key Features

1. **Ingredient Management**: Comprehensive ingredient database (500+ items) organized by type
2. **Personal Bar Inventory**: Session-based tracking with dynamic ingredient counts
3. **Intelligent Ingredient Matching**: Equivalency system handles brand variations
4. **Hybrid Cocktail Generation**:
   - **Exact Matches**: Classic recipes from curated JSON library
   - **Creative Twists**: AI-generated variations with substitution logic
5. **Advanced Filtering**: Multi-faceted filtering by base spirit, flavor, difficulty, and dietary restrictions
6. **Real-time Updates**: React Query handles cache invalidation and optimistic updates

## Project Structure

```
├── package.json                 # Dependencies and scripts
├── vite.config.ts              # Vite configuration with aliases
├── tailwind.config.ts          # Tailwind with custom theme
├── tsconfig.json               # TypeScript configuration
├── postcss.config.js           # PostCSS configuration
├── components.json             # shadcn/ui configuration
├── replit.md                   # Project documentation
├── 
├── shared/                     # Shared TypeScript types and schemas
│   └── schema.ts              # Drizzle database schema + Zod validation
├── 
├── server/                     # Express.js backend
│   ├── index.ts               # Main server entry point
│   ├── routes.ts              # API route definitions
│   ├── storage.ts             # Storage interface (memory + database)
│   ├── db.ts                  # Database connection and setup
│   ├── openai.ts              # OpenAI integration and cocktail generation
│   ├── recipeLibrary.ts       # Recipe loading and ingredient matching
│   ├── vision.ts              # Image recognition for ingredients
│   ├── canonicalize.ts        # Ingredient name normalization
│   ├── config.ts              # Environment configuration
│   └── vite.ts                # Vite development server integration
├── 
├── client/                     # React frontend
│   ├── index.html             # HTML template
│   ├── src/
│   │   ├── main.tsx           # React entry point
│   │   ├── App.tsx            # Main app component with routing
│   │   ├── index.css          # Global styles and CSS variables
│   │   ├── 
│   │   ├── pages/             # Page components
│   │   │   ├── home.tsx       # Main application page
│   │   │   ├── intro.tsx      # Introduction/onboarding page
│   │   │   └── landing.tsx    # Landing page
│   │   ├── 
│   │   ├── components/        # Reusable UI components
│   │   │   ├── ui/            # shadcn/ui components
│   │   │   └── [custom components]
│   │   ├── 
│   │   ├── lib/               # Utility functions
│   │   │   ├── queryClient.ts # React Query configuration
│   │   │   └── utils.ts       # Helper utilities
│   │   ├── 
│   │   ├── hooks/             # Custom React hooks
│   │   │   └── use-toast.ts   # Toast notification hook
│   │   └── 
│   │   └── styles/            # Additional styling
│   │       ├── oak-brass.css  # Custom theme colors
│   │       └── [other themes]
├── 
└── attached_assets/           # Static assets and data files
    ├── recipes_library.json   # Complete cocktail recipe database
    ├── bar_inventory_catalog.csv # Ingredient master list
    └── [encoding fixes and data files]
```

## Data Flow Architecture

### 1. Ingredient Management Flow
```
CSV Ingredients → Server Processing → Database Storage → API Endpoints → React Query → UI Components
```

### 2. Cocktail Generation Flow
```
User Ingredients → Recipe Matching → AI Substitution Logic → OpenAI API → Validated Results → Filtered Display
```

### 3. State Management Flow
```
User Actions → React Query Mutations → API Calls → Database Updates → Cache Invalidation → UI Updates
```

## Key Technical Implementations

### Ingredient Equivalency System
```typescript
// Handles brand variations and descriptor matching
const equivalencies = {
  "Standard Vodka": ["Vodka", "Premium Vodka", "Craft Vodka"],
  "Kahlúa": ["Coffee Liqueur", "Coffee Liqueur (Kahlúa)"],
  "London Dry Gin": ["Gin", "Premium Gin", "Craft Gin"]
}
```

### AI Cocktail Generation Pipeline
1. **Recipe Analysis**: Parse user ingredients against 221 classic recipes
2. **Substitution Logic**: AI-powered ingredient substitution with confidence scoring
3. **Validation**: Ensure substitutions maintain cocktail character
4. **Filtering**: Apply user preferences (dietary, complexity, etc.)

### Filtering System
Multi-dimensional filtering with real-time count updates:
- **Base Spirit**: Whiskey, Gin, Rum, Vodka, etc.
- **Flavor Profile**: Citrus, Sweet, Bitter, Herbal, etc.
- **Complexity**: Simple, Moderate, Complex
- **Dietary**: Low-calorie options

## Design System

### Color Palette (Bronze/Brass Theme)
```css
:root {
  --brass: hsl(38, 45%, 60%);           /* Primary accent */
  --brass-20: hsla(38, 45%, 60%, 0.2);  /* Light backgrounds */
  --hunter-green: #1B3B2F;             /* Primary dark */
  --burgundy: #4B1E29;                 /* Secondary dark */
  --cream: #F5E6D3;                    /* Light text */
}
```

### Component Styling
- **bourbon-button**: Brass gradient with subtle shadows
- **stock-card**: Dark panels with brass borders
- **custom-scrollbar**: Bronze-themed scrollbars
- **iOS-style toggles**: Brass activation colors

## Environment Configuration

### Required Environment Variables
```env
DATABASE_URL=postgresql://...          # Neon PostgreSQL connection
OPENAI_API_KEY=sk-...                 # OpenAI API access
NODE_ENV=development|production        # Environment mode
```

### Optional Configuration
- **REPL_ID**: Replit-specific integration
- **SESSION_SECRET**: Custom session security (auto-generated if not provided)

## API Endpoints

### Core Endpoints
```
GET  /api/ingredients/grouped          # Categorized ingredient list
GET  /api/bar-inventory/:sessionId     # User's bar inventory
PUT  /api/bar-inventory/:sessionId     # Update inventory
POST /api/cocktails/generate/:sessionId # Generate cocktail recommendations
GET  /api/saved-bars                   # Saved bar configurations
POST /api/saved-bars                   # Save current bar setup
POST /api/vision/recognize             # Image-based ingredient recognition
GET  /api/vision/config                # Vision API configuration
```

### Data Models
```typescript
// Core database schema (shared/schema.ts)
export const ingredients = pgTable('ingredients', {
  id: serial('id').primaryKey(),
  name: varchar('name', { length: 255 }).notNull(),
  category: varchar('category', { length: 100 }),
  subcategory: varchar('subcategory', { length: 100 }),
  // ... additional fields
});

export const barInventory = pgTable('bar_inventory', {
  id: varchar('id', { length: 255 }).primaryKey(),
  sessionId: varchar('session_id', { length: 255 }).notNull(),
  ingredients: text('ingredients').array().notNull().default([]),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});
```

## Development Workflow

### Local Development
```bash
# Install dependencies
npm install

# Start development server (runs both frontend and backend)
npm run dev

# Database operations
npm run db:push              # Push schema changes to database

# Type checking
npm run check
```

### Production Build
```bash
# Build for production
npm run build               # Builds both frontend and backend

# Start production server
npm start
```

## Key Dependencies

### Production Dependencies
- **React Ecosystem**: react, react-dom, react-hook-form
- **Backend Core**: express, drizzle-orm, @neondatabase/serverless
- **UI Components**: @radix-ui/* (complete component suite)
- **State Management**: @tanstack/react-query
- **AI Integration**: openai
- **Validation**: zod, drizzle-zod
- **Styling**: tailwindcss, tailwindcss-animate
- **Routing**: wouter
- **Utilities**: date-fns, clsx, class-variance-authority

### Development Dependencies
- **Build Tools**: vite, @vitejs/plugin-react, esbuild
- **TypeScript**: typescript, @types/*
- **Database Tools**: drizzle-kit
- **Replit Integration**: @replit/vite-plugin-cartographer

## Deployment Configuration

### Replit Deployment
- **Build Command**: `npm run build`
- **Start Command**: `npm start`
- **Environment**: Node.js with PostgreSQL database
- **Static Assets**: Served from `/dist/public`

### Database Setup
```typescript
// Automatic database initialization on startup
// Schema is automatically pushed to database
// No manual migrations required
```

## Future Enhancement Opportunities

1. **User Authentication**: Add persistent user accounts
2. **Recipe Sharing**: Community recipe contributions
3. **Inventory Tracking**: Quantity tracking and consumption analytics
4. **Advanced AI**: More sophisticated cocktail generation with seasonal preferences
5. **Mobile App**: React Native implementation
6. **Barcode Scanning**: Enhanced ingredient recognition
7. **Social Features**: Recipe sharing and rating system

## Performance Optimizations

- **React Query Caching**: Intelligent cache management with invalidation
- **Lazy Loading**: Code splitting for optimal bundle sizes
- **Database Indexing**: Optimized queries for ingredient matching
- **Image Optimization**: Efficient handling of ingredient photos
- **SSR Ready**: Architecture supports server-side rendering

This comprehensive export provides everything needed to understand, reproduce, and extend the Bar Atlas application.