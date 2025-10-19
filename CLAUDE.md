CLAUDE.MD

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

PROJECT OVERVIEW

This is a Google Gemini Hackathon project built on the T3 Stack, focused on building a multi-person video call application with AI capabilities including language translation, complexity adjustment, and comprehension monitoring.

Tech Stack:
- Next.js 15 (App Router)
- tRPC for type-safe API routes
- Drizzle ORM with PostgreSQL
- Clerk for authentication
- Tailwind CSS v4
- React 19

DEVELOPMENT COMMANDS

Code Quality:
- pnpm check            (Run linter and type check)
- pnpm lint             (Run ESLint)
- pnpm lint:fix         (Auto-fix ESLint issues)
- pnpm typecheck        (Run TypeScript type checking)
- pnpm format:check     (Check code formatting)
- pnpm format:write     (Format code with Prettier)

ARCHITECTURE

Database Schema (Drizzle ORM):
- Schema defined in src/server/db/schema.ts
- Uses multi-project schema with table prefix: google-gemini-hackathon-2_*
- Current tables: posts, todos
- All tables created via createTable helper function

tRPC API Structure:
- Root router: src/server/api/root.ts - all routers must be manually registered here
- Routers: src/server/api/routers/ - individual feature routers (post, todo)
- Server-side calls: Use api from src/trpc/server.ts in React Server Components
- Client-side calls: Use api from src/trpc/react.tsx in Client Components
- Context: Created in src/server/api/trpc.ts, includes request headers

App Structure (Next.js App Router):
- src/app/ - App Router pages and layouts
- src/app/_components/ - Server Components specific to pages
- src/components/ui/ - Reusable shadcn/ui components
- src/lib/ - Utility functions and shared code
- src/styles/ - Global styles and Tailwind

Authentication:
- Uses Clerk for authentication
- Middleware configured in src/middleware.ts
- Protected routes handled via Clerk middleware with custom matcher

Environment Variables:
- Schema validation via @t3-oss/env-nextjs in src/env.js
- Server vars: DATABASE_URL, NODE_ENV
- Add new env vars to schema in src/env.js and update .env.example
- Clerk env vars required (see .env.example)

IMPORTANT PATTERNS

Adding a New tRPC Router:
1. Create router file in src/server/api/routers/
2. Export router using createTRPCRouter
3. Import and register in src/server/api/root.ts

Database Schema Changes:
1. Modify src/server/db/schema.ts
2. Run pnpm db:generate to create migration
3. Run pnpm db:migrate or pnpm db:push

Using tRPC in Components:
- Server Components: import { api } from "~/trpc/server"
- Client Components: import { api } from "~/trpc/react" (requires "use client")
- Server components can directly await API calls
- Client components use React Query hooks

Path Aliases:
- ~/* maps to src/* (configured in tsconfig.json)

Package Manager:
- Uses pnpm (v10.16.1)
- Lock file: pnpm-lock.yaml
- Install dependencies: pnpm i

IMPORTANT INSTRUCTIONS
- Do not write markdown files for changes made unless it affects the steps a user needs to take to use the project.

---

HACKATHON INFORMATION

EVENT SCHEDULE

Saturday, October 18:
- 9:00 AM: Doors open
- 11:00 AM: Welcome Kick-Off
- 1:00 PM: Lunch
- 7:00 PM: Dinner
- 10:00 PM: Doors close (overnight stay, no re-entry)

Sunday, October 19:
- 9:00 AM: Doors open & breakfast
- 12:00 PM: HACKING STOPS & SUBMISSION DEADLINE (CRITICAL)
- 12:15 PM: First round judging
- 1:00 PM: Lunch
- 2:00 PM: Finalists announced & demos
- 3:15 PM: Winners announced & closing keynote
- 5:00 PM: Doors close

CRITICAL RULES & REQUIREMENTS

MUST FOLLOW:
- Open Source: ALL demo components must be published under approved open source license
- New Work Only: Start from scratch during hackathon - no previous work allowed
- Team Size: Maximum 4 members
- Theme: Multimodal Agents using Google Gemini

AUTOMATIC DISQUALIFICATION:
- Violations of legal, ethical, or platform policies
- Using code/data/assets without rights
- Any of these BANNED project types:
  * AI Mental Health Advisor
  * Basic RAG Applications
  * Streamlit Applications
  * Image Analyzers
  * "AI for Education" Chatbot
  * AI Job Application Screener
  * AI Nutrition Coach
  * Personality Analyzers
  * Medical advice generators

PROBLEM STATEMENT

Build a Multimodal Agent solution using Google Gemini as foundation. Must:
- Create new tools/apps/services powered by Gemini APIs
- Combine Gemini with external systems (databases, sensors, workflows)
- Design extensions that make Gemini more useful, scalable, or domain-specific

Example Winning Project Ideas:
- Realtime voice copilot watching live camera feed + operating desktop apps with human approval gates
- Chart/diagram tutor explaining multi-step STEM problems from photos of whiteboards/schematics
- Multimodal meeting aide with live transcription, action item detection from slides/screen shares
- Red-teaming agent for CVE discovery and exploitation

JUDGING & SUBMISSION

Submission Requirements:
- Demo video: 1 minute, uploaded to YouTube/Loom/similar
- Submit at: https://cerebralvalley.ai/e/2025-ted-ai-hackathon/hackathon/submit
- Must be completed by 12:00 PM Sunday

Judging Criteria:
- Demo (50%): Implementation quality - does it actually work?
- Impact (25%): Long-term potential, fits problem statement, usefulness
- Creativity (15%): Innovation and uniqueness
- Pitch (10%): Presentation effectiveness

Judging Process:
- Round 1: Individual judging (3 min pitch + 1-2 min Q&A)
- Round 2: Top 6 teams demo on stage (3 min pitch + 2-3 min Q&A)

RESOURCES

Google Resources:
- AI Studio: https://aistudio.google.com/
- Opal: https://opal.google/landing/
- Jules: https://jules.google/

Partner Resources:
- Vectara: 30-day trial, RAG & agentic apps, API docs, SDKs
- Fetch AI: Decentralized AI agent platform, developer docs
- Oracle: Free OCI compute, MySQL HeatWave, GenAI services
- Dataiku: Free OpenAI/Gemini access, collaborative platform
- Block: Goose framework + OpenRouter credits

FETCH.AI BONUS CHALLENGE

Goal: Build best Gemini-powered agent on Agentverse marketplace

Requirements:
- Use Google Gemini capabilities
- Deploy to Fetch.ai Agentverse (discoverable via ASI:One LLM)
- Integrate MCPs (Model Context Protocol) for real-world actions

What Makes a Winning Agent:
- Solves Real Problem: Business automation, content creation, data analysis, customer service, specialized tasks
- Leverages Gemini Strengths: Multimodal (text/images/video/audio), long context, code execution, reasoning
- Takes Action with MCPs: File operations, API integration, code execution, tool access, workflow automation
- Discoverable on ASI:One: Clear documentation, specialized purpose, chat protocol enabled, reliable performance

PAST WINNING PROJECTS (Reference for inspiration):
- Gentoo: GPT-5 for marketing campaign simulations
- Sussi: Student monitoring app for teachers (LlaMa-4 reads screens)
- PromiseKeeper: Watches screen to find commitments and helps resolve them
- OrgLens: AI-powered expert matching system with knowledge graph
- Eyespeak: Eye movement communication for ALS/cerebral palsy patients
- AI Laser Sentinel: Edge-deployed AI laser for drone defense
- Overwatch: AI image segmentation and search over military UAV footage