# Overview

This is a cocktail recipe application built with React (frontend) and Express.js (backend). The app allows users to manage their personal bar inventory by selecting ingredients they have available, and presumably find cocktail recipes based on those ingredients. The application uses a modern tech stack with TypeScript throughout, shadcn/ui components for the frontend, and Drizzle ORM for database operations.

# User Preferences

Preferred communication style: Simple, everyday language.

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
- **Ingredient Management**: CRUD operations for cocktail ingredients
- **Personal Bar Inventory**: Session-based tracking of user's available ingredients
- **Recipe Discovery**: Framework in place for finding recipes based on available ingredients
- **Real-time Updates**: React Query handles cache invalidation and real-time UI updates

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