# Feature: Migrate Gemini Meeting Assistant to Next.js App Router

## Feature Description
Migrate the standalone Gemini Meeting Assistant application (currently a Vite + React app) into the existing Next.js 15 T3 Stack project structure. The meeting assistant will become a new route at `/meet` within the Next.js application, maintaining all its functionality while integrating with the project's authentication, styling, and architectural patterns.

## User Story
As a developer working on the Google Gemini Hackathon project
I want to integrate the Gemini Meeting Assistant into the main Next.js application
So that users can access meeting assistant features alongside other application features in a unified experience

## Problem Statement
The Gemini Meeting Assistant currently exists as a separate Vite-based React application with its own dependencies, build process, and configuration. This separation creates:
- Duplicate dependencies (React 19, TypeScript, etc.)
- Separate build and deployment processes
- Inconsistent styling and authentication patterns
- Difficulty sharing components and utilities between applications
- Extra overhead in maintaining two separate codebases

## Solution Statement
Migrate all Gemini Meeting Assistant code into the Next.js application structure at `src/app/meet`, converting components to Next.js 15 App Router patterns, integrating with Clerk authentication, adopting Tailwind CSS v4 styling, and adding the `@google/genai` dependency to the main project. After successful migration, remove the original standalone folder.

## Relevant Files

### Existing Files
- **gemini-meeting-assistant/App.tsx** - Main application component with layout and state management
- **gemini-meeting-assistant/components/Controls.tsx** - Start/stop meeting controls
- **gemini-meeting-assistant/components/LiveTranscript.tsx** - Real-time transcript display
- **gemini-meeting-assistant/components/InsightsPanel.tsx** - Meeting insights visualization
- **gemini-meeting-assistant/components/ParticipantsPanel.tsx** - Participant notes display
- **gemini-meeting-assistant/components/IconComponents.tsx** - SVG icon components
- **gemini-meeting-assistant/hooks/useMeetingAssistant.ts** - Core hook managing Gemini Live API integration
- **gemini-meeting-assistant/types.ts** - TypeScript type definitions
- **gemini-meeting-assistant/package.json** - Dependencies to migrate (@google/genai)
- **package.json** - Main project dependencies (will add @google/genai)
- **src/env.js** - Environment variable schema (will add GEMINI_API_KEY)
- **src/app/layout.tsx** - Root layout with Clerk authentication

### New Files
- **src/app/meet/page.tsx** - Meeting assistant page (Client Component)
- **src/app/meet/layout.tsx** - Optional layout for meeting route
- **src/hooks/useMeetingAssistant.ts** - Migrated meeting assistant hook
- **src/lib/gemini-client.ts** - Gemini API client initialization
- **src/components/meet/Controls.tsx** - Migrated controls component
- **src/components/meet/LiveTranscript.tsx** - Migrated transcript component
- **src/components/meet/InsightsPanel.tsx** - Migrated insights component
- **src/components/meet/ParticipantsPanel.tsx** - Migrated participants component
- **src/components/meet/IconComponents.tsx** - Migrated icon components
- **src/types/meeting.ts** - Migrated TypeScript types

## Implementation Plan

### Phase 1: Foundation
Prepare the Next.js project for the meeting assistant integration by:
1. Adding the `@google/genai` package dependency to the main project
2. Updating environment variable schema to include `NEXT_PUBLIC_GEMINI_API_KEY`
3. Creating the directory structure for meet-related components and hooks
4. Reviewing and documenting any styling or pattern conflicts

### Phase 2: Core Implementation
Migrate all meeting assistant code into the Next.js structure:
1. Copy and adapt TypeScript types to `src/types/meeting.ts`
2. Migrate icon components to `src/components/meet/IconComponents.tsx`
3. Migrate UI components (Controls, LiveTranscript, InsightsPanel, ParticipantsPanel) to `src/components/meet/`
4. Adapt the `useMeetingAssistant` hook to work with Next.js environment variables
5. Create the main meeting page at `src/app/meet/page.tsx` as a Client Component
6. Update all import paths to use Next.js path aliases (`~/*`)

### Phase 3: Integration
Integrate the migrated code with existing Next.js patterns:
1. Ensure Clerk authentication protects the `/meet` route
2. Verify Tailwind CSS v4 styling works correctly
3. Test the Gemini Live API integration in the Next.js environment
4. Add navigation links to the meeting assistant from the homepage
5. Validate environment variable configuration
6. Remove the original `gemini-meeting-assistant` folder after successful migration

## Step by Step Tasks

### Step 1: Install Dependencies
- Install `@google/genai` package using pnpm: `pnpm add @google/genai`
- Verify the package is added to package.json and pnpm-lock.yaml

### Step 2: Update Environment Configuration
- Update `src/env.js` to add `NEXT_PUBLIC_GEMINI_API_KEY` to client schema
- Update `.env.example` to document the new environment variable
- Copy `GEMINI_API_KEY` from `gemini-meeting-assistant/.env.local` to main `.env` as `NEXT_PUBLIC_GEMINI_API_KEY`

### Step 3: Create Directory Structure
- Create `src/app/meet/` directory for the meeting route
- Create `src/components/meet/` directory for meeting-specific components
- Create `src/types/` directory if it doesn't exist
- Create `src/hooks/` directory if it doesn't exist

### Step 4: Migrate TypeScript Types
- Copy `gemini-meeting-assistant/types.ts` to `src/types/meeting.ts`
- Update exports and ensure they follow Next.js conventions
- Verify type definitions are compatible with the project's TypeScript configuration

### Step 5: Migrate Icon Components
- Copy `gemini-meeting-assistant/components/IconComponents.tsx` to `src/components/meet/IconComponents.tsx`
- Ensure SVG components follow Next.js patterns
- Verify components render correctly in the Next.js environment

### Step 6: Migrate UI Components
- Copy `gemini-meeting-assistant/components/Controls.tsx` to `src/components/meet/Controls.tsx`
- Copy `gemini-meeting-assistant/components/LiveTranscript.tsx` to `src/components/meet/LiveTranscript.tsx`
- Copy `gemini-meeting-assistant/components/InsightsPanel.tsx` to `src/components/meet/InsightsPanel.tsx`
- Copy `gemini-meeting-assistant/components/ParticipantsPanel.tsx` to `src/components/meet/ParticipantsPanel.tsx`
- Update all import paths to use `~/*` alias
- Update imports to reference `~/types/meeting` instead of relative paths
- Ensure all components are properly typed and use Client Component directive if needed

### Step 7: Migrate Meeting Assistant Hook
- Copy `gemini-meeting-assistant/hooks/useMeetingAssistant.ts` to `src/hooks/useMeetingAssistant.ts`
- Update environment variable access from `process.env.API_KEY` to `process.env.NEXT_PUBLIC_GEMINI_API_KEY`
- Update imports to use Next.js path aliases
- Verify the hook works correctly in Next.js client-side environment

### Step 8: Create Meeting Page
- Create `src/app/meet/page.tsx` as a Client Component
- Adapt the layout from `gemini-meeting-assistant/App.tsx`
- Use the migrated components and hook
- Add "use client" directive at the top
- Ensure Tailwind CSS classes work correctly
- Maintain the same UI structure and functionality

### Step 9: Test Meeting Assistant Functionality
- Run `pnpm dev` and navigate to `/meet`
- Test microphone permission request
- Test starting and stopping the meeting assistant
- Test live transcription functionality
- Test insights generation
- Test participant notes generation
- Verify all UI components render and function correctly

### Step 10: Integrate with Navigation
- Update `src/app/page.tsx` to add a navigation link to `/meet`
- Add a prominent "Meeting Assistant" button or link in the hero or navigation section
- Ensure the link uses Next.js `Link` component for client-side navigation

### Step 11: Verify Authentication
- Ensure the `/meet` route is protected by Clerk authentication
- Test that unauthenticated users are redirected to sign-in
- Verify authenticated users can access the meeting assistant

### Step 12: Code Quality and Type Checking
- Run `pnpm typecheck` to ensure no TypeScript errors
- Run `pnpm lint` to check for linting issues
- Fix any type errors or linting issues
- Run `pnpm format:write` to format code consistently

### Step 13: Remove Original Folder
- Verify all functionality works in the new `/meet` route
- Delete the `gemini-meeting-assistant` folder
- Verify git status shows the folder is removed

### Step 14: Final Validation
- Run all validation commands to ensure zero regressions
- Test the complete user flow from homepage to meeting assistant
- Verify environment variables are correctly configured
- Test build process completes successfully

## Testing Strategy

### Unit Tests
- Test `useMeetingAssistant` hook state management
- Test component rendering with various props
- Test audio utility functions (encode, createBlob)
- Test insight and participant note parsing

### Integration Tests
- Test Gemini Live API connection and disconnection
- Test microphone permission flow
- Test real-time transcription updates
- Test insights and participant notes generation intervals
- Test error handling for API failures
- Test component integration in the main page

### Edge Cases
- User denies microphone permission
- API key is missing or invalid
- Network connection drops during a meeting
- Very long transcripts (memory/performance)
- Rapid start/stop cycling
- Browser without Web Audio API support
- Empty or very short transcripts (should not generate notes)

## Acceptance Criteria
1. ✅ The `@google/genai` package is installed and listed in main package.json
2. ✅ Environment variable `NEXT_PUBLIC_GEMINI_API_KEY` is configured in env.js and .env
3. ✅ All components are migrated to `src/components/meet/` with updated imports
4. ✅ The `useMeetingAssistant` hook is migrated to `src/hooks/` and uses Next.js env vars
5. ✅ The meeting assistant is accessible at `/meet` route
6. ✅ All meeting assistant functionality works identically to the original Vite app:
   - Microphone access and audio capture
   - Live transcription display
   - Insights generation every 10 seconds
   - Participant notes generation every 30 seconds
   - Start/stop controls
7. ✅ The UI matches the original design with Tailwind CSS v4
8. ✅ The route is protected by Clerk authentication
9. ✅ Navigation to `/meet` is available from the homepage
10. ✅ TypeScript compilation succeeds with no errors
11. ✅ ESLint passes with no errors
12. ✅ The original `gemini-meeting-assistant` folder is removed
13. ✅ The application builds successfully for production
14. ✅ All existing features (homepage, todo) continue to work without regression

## Validation Commands
Execute every command to validate the feature works correctly with zero regressions.

```bash
# Type checking
pnpm typecheck

# Linting
pnpm lint

# Format check
pnpm format:check

# Build for production
pnpm build

# Run development server and manually test
pnpm dev
# Then navigate to:
# - http://localhost:3000 (homepage should still work)
# - http://localhost:3000/todo (todo page should still work)
# - http://localhost:3000/meet (new meeting assistant should work)

# Test meeting assistant functionality:
# 1. Click start listening button
# 2. Grant microphone permission
# 3. Speak into microphone and verify live transcription appears
# 4. Wait 10 seconds and verify insights panel updates
# 5. Wait 30 seconds and verify participant notes appear
# 6. Click stop listening and verify cleanup works
# 7. Verify no console errors
```

## Notes

### Environment Variables
The original Vite app used `process.env.API_KEY` accessed at runtime. In Next.js:
- Client-side environment variables must be prefixed with `NEXT_PUBLIC_`
- Use `NEXT_PUBLIC_GEMINI_API_KEY` instead of `API_KEY`
- Update the hook to use `process.env.NEXT_PUBLIC_GEMINI_API_KEY`

### Client Components
All meeting assistant components must be Client Components because they:
- Use React hooks (useState, useRef, useCallback, useEffect)
- Access browser APIs (navigator.mediaDevices, AudioContext)
- Handle real-time user interactions

### Tailwind CSS Migration
The original app uses Tailwind CSS with similar utility classes. Verify:
- All color classes (gray-900, cyan-400, etc.) work in v4
- Backdrop blur effects work correctly
- Responsive breakpoints (md:, lg:) function as expected

### Path Aliases
Update all imports to use the `~/*` alias which maps to `src/*`:
- `~/types/meeting`
- `~/hooks/useMeetingAssistant`
- `~/components/meet/Controls`

### Audio Processing
The Web Audio API usage should work identically in Next.js since it runs in the browser. Key considerations:
- ScriptProcessorNode is deprecated but still functional
- Consider migrating to AudioWorklet in the future for better performance
- Ensure 16kHz sample rate matches Gemini API requirements

### Future Enhancements
After successful migration, consider:
- Adding database storage for meeting transcripts
- Creating tRPC endpoints for server-side Gemini API calls
- Adding user-specific meeting history
- Implementing meeting rooms with multiple participants
- Adding export functionality for transcripts and insights
