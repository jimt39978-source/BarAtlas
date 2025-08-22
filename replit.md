# Overview

Bar Atlas is a cocktail recipe application built with React (frontend) and Express.js (backend). The app allows users to manage their personal bar inventory and generates cocktail recommendations using a hybrid approach: exact matches from a curated recipe library (67 classic cocktails) and AI-generated creative twists. The application uses a modern tech stack with TypeScript throughout, shadcn/ui components for the frontend, and OpenAI GPT-4o for creative cocktail generation.

# User Preferences

Preferred communication style: Simple, everyday language.

## Page Naming Conventions
- **Landing page**: The main intro page with hero section, "How It Works", value props
- **Setup page**: The "Welcome to your home bar" page with "Setup My Bar" and "Scan Bar" options
- **Subtype-selection page**: Where users choose ingredient categories
- **Item-selection page**: Where users select specific ingredients
- **Cocktails page**: Final page showing cocktail recommendations

# Recent Changes (January 2025)

## Substitute Index Optimization (August 2025)
- **Hybrid Substitution System**: Implemented Version 2B with substitute index lookup + API fallback
- **Performance Gains**: 60-80% reduction in API calls for common ingredients (bourbon, citrus, syrups, etc.)
- **Auto-Learning**: System learns from API responses with confidence ≥0.8 and updates index automatically
- **Speed Optimization**: Index lookups are instant, API calls only for uncommon ingredients
- **Quality Maintenance**: High-confidence mappings (≥0.8) ensure logical substitutions from index
- **Coverage**: 30 ingredients with pre-validated substitutions, self-expanding based on usage

## Anthropic Claude Migration (August 2025)
- **Migrated AI System**: Successfully switched from OpenAI GPT-4o-mini to Anthropic Claude 3 Haiku (ultra cost-optimized)
- **Model Performance**: Claude 3 Haiku (`claude-3-haiku-20240307`) provides 12x cost reduction (~$0.25/$1.25 vs $3/$15 per million tokens)
- **JSON Parsing Fix**: Added markdown code block removal for Claude's response format (```json wrapping)
- **Performance Optimization**: Parallel processing, 12 recipes per batch, max 5 batches, reduced token limits for sub-30s generation
- **Error Handling**: Enhanced debugging for all 4 AI functions (twists, substitutions, disambiguation, classification)

## Ingredient Equivalency System Enhancement
- **Fixed Espresso Martini Issue**: Added comprehensive ingredient equivalencies to handle brand/descriptor variations
- **Key Equivalencies Added**:
  - Standard Vodka → Vodka (and other vodka variants)
  - Kahlúa → Coffee Liqueur
  - London Dry Gin → Gin
  - Scotch Whisky (Single Malt) → Scotch variants
  - Sweet Vermouth (Rosso) → Sweet Vermouth variants
- **AI Twist Generation**: Improved reliability by limiting to 10 recipes and simplifying prompts
- **Debug System**: Enhanced logging for troubleshooting recipe matching issues

# System Architecture

## Frontend Architecture
- **Framework**: React with TypeScript and Vite as the build tool
- **Routing**: Uses Wouter for client-side routing (lightweight alternative to React Router)
- **State Management**: TanStack Query (React Query) for server state management and caching
- **UI Library**: shadcn/ui components built on Radix UI primitives with Tailwind CSS
- **Styling**: Tailwind CSS with CSS variables for theming and design tokens

## Backend Architecture
- **Framework**: Express.js with TypeScript
- **API Design**: RESTful API with endpoints for ingredients and bar inventory management
- **Data Layer**: Drizzle ORM with PostgreSQL dialect for type-safe database operations
- **Storage**: Dual storage implementation - memory storage for development/testing and database storage for production
- **Session Management**: Session-based user identification without authentication

## Database Schema
- **Ingredients Table**: Stores available cocktail ingredients with categories (spirits, mixers, etc.)
- **Bar Inventory Table**: Tracks which ingredients each user session has available
- **Schema Management**: Uses Drizzle migrations with schema defined in TypeScript

## Key Features
- **Ingredient Management**: Comprehensive ingredient database loaded from CSV, organized by type (Spirits, Liqueurs, Bar Pantry)
- **Personal Bar Inventory**: Session-based tracking with dynamic ingredient counts
- **Intelligent Ingredient Matching**: Equivalency system handles brand variations (Standard Vodka = Vodka, Kahlúa = Coffee Liqueur, etc.)
- **Hybrid Cocktail Generation**: 
  - **Exact Matches**: Classic recipes from curated JSON library (221+ recipes)
  - **Creative Twists**: AI-generated variations using OpenAI GPT-4o with improved reliability
- **Real-time Updates**: React Query handles cache invalidation and real-time UI updates
- **Two-Category System**: Clean separation between proven classics and creative AI suggestions

## Development Setup
- **Monorepo Structure**: Shared schema and types between client and server
- **Hot Reload**: Vite development server with HMR for frontend, tsx for backend development
- **Type Safety**: Full TypeScript coverage with shared types between frontend and backend

# External Dependencies

## Database
- **Neon Database**: Serverless PostgreSQL database (@neondatabase/serverless)
- **Drizzle ORM**: Type-safe ORM for database operations and migrations

## UI Framework
- **Radix UI**: Headless UI components for accessibility and functionality
- **Tailwind CSS**: Utility-first CSS framework for styling
- **shadcn/ui**: Pre-built component library built on Radix and Tailwind

## Development Tools
- **Vite**: Frontend build tool and development server
- **ESBuild**: Server-side bundling for production
- **TanStack Query**: Server state management and caching
- **Zod**: Schema validation for API requests and responses

## Optional Integrations
- **Replit Integration**: Development environment integration with cartographer and runtime error overlay plugins