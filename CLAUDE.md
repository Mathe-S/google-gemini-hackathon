# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is a Google Gemini Hackathon project built on the T3 Stack, focused on building a multi-person video call application with AI capabilities including language translation, complexity adjustment, and comprehension monitoring.

**Tech Stack:**
- Next.js 15 (App Router)
- tRPC for type-safe API routes
- Drizzle ORM with PostgreSQL
- Clerk for authentication
- Tailwind CSS v4
- React 19

## Development Commands

### Code Quality
```bash
pnpm check            # Run linter and type check
pnpm lint             # Run ESLint
pnpm lint:fix         # Auto-fix ESLint issues
pnpm typecheck        # Run TypeScript type checking
pnpm format:check     # Check code formatting
pnpm format:write     # Format code with Prettier
```

## Architecture

### Database Schema (Drizzle ORM)
- Schema defined in `src/server/db/schema.ts`
- Uses multi-project schema with table prefix: `google-gemini-hackathon-2_*`
- Current tables: `posts`, `todos`
- All tables created via `createTable` helper function

### tRPC API Structure
- **Root router**: `src/server/api/root.ts` - all routers must be manually registered here
- **Routers**: `src/server/api/routers/` - individual feature routers (post, todo)
- **Server-side calls**: Use `api` from `src/trpc/server.ts` in React Server Components
- **Client-side calls**: Use `api` from `src/trpc/react.tsx` in Client Components
- **Context**: Created in `src/server/api/trpc.ts`, includes request headers

### App Structure (Next.js App Router)
- `src/app/` - App Router pages and layouts
- `src/app/_components/` - Server Components specific to pages
- `src/components/ui/` - Reusable shadcn/ui components
- `src/lib/` - Utility functions and shared code
- `src/styles/` - Global styles and Tailwind

### Authentication
- Uses Clerk for authentication
- Middleware configured in `src/middleware.ts`
- Protected routes handled via Clerk middleware with custom matcher

### Environment Variables
- Schema validation via `@t3-oss/env-nextjs` in `src/env.js`
- Server vars: `DATABASE_URL`, `NODE_ENV`
- Add new env vars to schema in `src/env.js` and update `.env.example`
- Clerk env vars required (see `.env.example`)

## Important Patterns

### Adding a New tRPC Router
1. Create router file in `src/server/api/routers/`
2. Export router using `createTRPCRouter`
3. Import and register in `src/server/api/root.ts`

### Database Schema Changes
1. Modify `src/server/db/schema.ts`
2. Run `pnpm db:generate` to create migration
3. Run `pnpm db:migrate` or `pnpm db:push`

### Using tRPC in Components
- Server Components: `import { api } from "~/trpc/server"`
- Client Components: `import { api } from "~/trpc/react"` (requires "use client")
- Server components can directly await API calls
- Client components use React Query hooks

### Path Aliases
- `~/*` maps to `src/*` (configured in tsconfig.json)

## Package Manager
- Uses pnpm (v10.16.1)
- Lock file: `pnpm-lock.yaml`
- Install dependencies: `pnpm i`
