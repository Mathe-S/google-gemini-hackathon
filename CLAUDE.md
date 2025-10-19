CLAUDE.MD

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

PROJECT OVERVIEW

This is a Google Gemini Hackathon project built on the T3 Stack. The application combines real-time video conferencing with AI-powered features including:
- Real-time face detection and recognition in video calls
- Live meeting transcription and AI insights using Google Gemini
- Telegram integration for capturing notes, photos, and voice messages
- Voice transcription using Gemini's multimodal capabilities
- P2P video calling with PeerJS
- User authentication and account management

Tech Stack:
- Next.js 15 (App Router)
- tRPC for type-safe API routes
- Drizzle ORM with PostgreSQL
- Clerk for authentication
- Tailwind CSS v4
- React 19
- Google Gemini AI (Live API & Multimodal API)
- PeerJS for WebRTC video calls
- face-api.js for facial recognition
- Google Cloud Storage for media files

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
- Current tables: users, posts, todos, notes
- All tables created via createTable helper function

Tables:
- users: Clerk user authentication with Telegram integration (telegramId, telegramConnectionToken)
- posts: Sample posts table (from T3 template)
- todos: Task management with status, assignee, tags, and ordering
- notes: Daily notes and media storage (text, photos, audio) linked to users/Telegram

tRPC API Structure:
- Root router: src/server/api/root.ts - all routers must be manually registered here
- Routers: src/server/api/routers/ - individual feature routers (post, todo, user, telegram)
- Server-side calls: Use api from src/trpc/server.ts in React Server Components
- Client-side calls: Use api from src/trpc/react.tsx in Client Components
- Context: Created in src/server/api/trpc.ts, includes request headers

API Routers:
- post: Basic post CRUD operations (T3 template)
- todo: Task management (create, update, delete, reorder)
- user: User management, Telegram connection code generation, sync with Clerk
- telegram: Webhook handler for Telegram bot (text, photos, audio, voice transcription)

App Structure (Next.js App Router):
- src/app/ - App Router pages and layouts
- src/app/_components/ - Server Components specific to pages
- src/components/ui/ - Reusable shadcn/ui components
- src/components/camera/ - Camera page components (VideoDisplay, CameraControls, etc.)
- src/lib/ - Utility functions and shared code
- src/hooks/ - React custom hooks (useMeetingAssistant, useCamera, useFaceDetection, etc.)
- src/styles/ - Global styles and Tailwind

Pages:
- /: Home dashboard with feature cards (protected by Clerk auth)
- /camera: Real-time face detection and P2P video calling
- /camera/manage: Face database and person management
- /meet: Meeting assistant with live transcription and AI insights
- /settings: Telegram connection and user settings
- /todo: Task management interface

Authentication:
- Uses Clerk for authentication
- Middleware configured in src/middleware.ts
- Protected routes handled via Clerk middleware with custom matcher

Environment Variables:
- Schema validation via @t3-oss/env-nextjs in src/env.js
- Server vars: DATABASE_URL, NODE_ENV, GEMINI_API_KEY, TELEGRAM_BOT_TOKEN, GOOGLE_CLOUD_*
- Client vars: NEXT_PUBLIC_GEMINI_API_KEY, NEXT_PUBLIC_WEBSITE_URL, NEXT_PUBLIC_PEER_SERVER_*
- Add new env vars to schema in src/env.js and update .env.example
- Clerk env vars required (see .env.example)
- Google Cloud Storage credentials for media file storage
- Telegram bot token for webhook integration

KEY FEATURES IMPLEMENTED

Face Recognition System:
- Real-time face detection using face-api.js with TinyFaceDetector
- Face descriptor computation and storage in IndexedDB
- Recognition confidence scoring with configurable thresholds
- Unknown person detection with notification queue
- Database management at src/lib/face-database.ts, src/lib/face-recognition-manager.ts
- Settings panel for adjusting recognition parameters (confidence, capture intervals)

P2P Video Calling:
- WebRTC peer-to-peer connections using PeerJS
- Remote face detection on peer video streams
- Connection management with peer IDs
- Dual video display (local + remote) with face overlays
- Custom hooks: usePeerConnection, useRemoteFaceDetection

Meeting Assistant (Gemini Live API):
- Real-time audio transcription using Gemini Live API
- Live transcript display with history
- AI-generated insights (sentiment, emotions, attention levels)
- Participant note summaries
- Adaptive audio filtering to reduce background noise
- Volume threshold calibration for speech detection
- Implementation: src/hooks/useMeetingAssistant.ts

Telegram Integration:
- Webhook-based message processing from N8N
- Text messages appended to daily markdown notes (organized by date)
- Photo/audio/file upload to Google Cloud Storage
- Voice message transcription using Gemini's multimodal API
- User account linking via verification codes
- Connection flow: Generate code in /settings → Send to Telegram bot
- Implementation: src/server/api/routers/telegram.ts, src/lib/telegram-api.ts, src/lib/gemini-transcription.ts

AI Agent Recommendations:
- Configurable UI elements for showing agent recommendations
- Context-aware suggestions during meetings
- Component: src/components/AgentRecommender.tsx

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

Working with Gemini AI:
- Live API for real-time transcription: Use GoogleGenAI from @google/genai
- Multimodal API for audio/image processing: Use for transcription, vision tasks
- Always use structured output with responseSchema for JSON responses
- Handle streaming responses in real-time with LiveServerMessage
- Audio format: PCM 16-bit, 16kHz sample rate for Live API
- Reference: src/hooks/useMeetingAssistant.ts (Live API), src/lib/gemini-transcription.ts (Multimodal)

Working with Face Detection:
- Models loaded from public/models/ directory (face-api.js)
- Use TinyFaceDetector for performance in real-time scenarios
- Face descriptors are 128-dimensional arrays
- Store in IndexedDB using src/lib/face-database.ts
- Recognition threshold typically 0.4-0.6 (configurable)
- Use canvas overlay for drawing detection boxes

Custom Hooks Pattern:
- useCamera: Manages webcam stream and video element refs
- useFaceDetection: Local face detection with configurable intervals
- useRemoteFaceDetection: Face detection on remote peer streams
- usePeerConnection: PeerJS connection management
- useMeetingAssistant: Gemini Live API integration for transcription
- useNotificationQueue: Queue-based notification system for unknown persons
- All hooks use refs for performance-critical state (avoid re-renders)

IMPORTANT INSTRUCTIONS
- Do not write markdown files for changes made unless it affects the steps a user needs to take to use the project.
- When working with face detection, always ensure models are loaded before processing
- For real-time features, use refs instead of state for high-frequency updates
- Test Telegram webhooks locally using ngrok or similar tunneling service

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

---

PROJECT STATUS & ACCOMPLISHMENTS

What's Been Built (Based on Git History):
1. ✅ Core Infrastructure
   - T3 Stack setup with Next.js 15, tRPC, Drizzle ORM, Clerk auth
   - Database schema with users, notes, todos tables
   - Environment configuration with Gemini API keys
   - Route protection middleware for authentication

2. ✅ Face Recognition System
   - Real-time face detection using face-api.js
   - Face database storage in IndexedDB
   - Person detection and unknown person notifications
   - Configurable recognition settings (thresholds, intervals)
   - Database management UI at /camera/manage

3. ✅ P2P Video Calling
   - WebRTC implementation with PeerJS
   - Peer connection management with connection cards
   - Remote video stream display
   - Remote face detection on peer streams
   - Fixed remote stream not appearing issue (latest commit)

4. ✅ Meeting Assistant with Gemini Live API
   - Real-time audio transcription using Gemini Live API
   - Live transcript with history tracking
   - AI-generated insights (sentiment, emotions, attention)
   - Participant note summaries
   - Adaptive audio filtering and volume thresholds
   - Speech controls for start/stop recording

5. ✅ Telegram Integration
   - Webhook handler for Telegram bot messages (via N8N)
   - Text message → Daily notes (markdown, date-organized)
   - Photo/audio/file → Google Cloud Storage upload
   - Voice message transcription using Gemini Multimodal API
   - User account connection via verification codes
   - Settings page for generating connection codes

6. ✅ UI/UX Polish
   - Home dashboard with feature cards
   - Clean navigation with Clerk authentication
   - Settings panel for face recognition parameters
   - Agent recommendations component (configurable)
   - Dark mode styles removed for consistency

Key Files to Reference:
- Camera: src/app/camera/page.tsx, src/hooks/useCamera.ts, src/hooks/useFaceDetection.ts
- Meeting: src/app/meet/page.tsx, src/hooks/useMeetingAssistant.ts
- Telegram: src/server/api/routers/telegram.ts, src/lib/gemini-transcription.ts
- Face Recognition: src/lib/face-database.ts, src/lib/face-recognition-manager.ts
- P2P: src/hooks/usePeerConnection.ts, src/components/camera/P2PConnectionCard.tsx

Recent Improvements (Last 10 Commits):
- Fixed remote stream not appearing in P2P calls
- Implemented route protection middleware for auth
- Removed meeting assistant page to streamline structure
- Connected Telegram to user accounts
- Improved person detection accuracy
- Modularized camera page with custom hooks
- Added volume thresholds and caching for better performance
- Refactored components for better maintainability

What's Working:
- ✅ Real-time face detection and recognition
- ✅ P2P video calls with face detection on both streams
- ✅ Live meeting transcription with AI insights
- ✅ Telegram bot integration with voice transcription
- ✅ User authentication and account management
- ✅ Google Cloud Storage for media files
- ✅ Daily note organization by date

Known Challenges Addressed:
- Remote peer video stream visibility (FIXED in commit 6af1e9a)
- Audio filtering to reduce background noise (IMPROVED with adaptive thresholds)
- Better person detection accuracy (IMPROVED in commit 74a1f1a)
- Telegram body already read errors (FIXED via archived specs)
- Dark mode background inconsistencies (REMOVED in commit 159f40c)

Next Steps for Demo:
1. Test end-to-end flow: Auth → Camera → P2P Call → Face Recognition
2. Test Telegram integration: Send messages → Check daily notes
3. Test meeting assistant: Record audio → Get transcription + insights
4. Prepare 1-minute demo video showing multimodal agent capabilities
5. Highlight Gemini Live API usage and multimodal features
6. Submit by 12:00 PM Sunday, October 19