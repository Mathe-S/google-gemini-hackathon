# Person Recognition System - Implementation Checklist

## Project Overview

Real-time incremental person recognition system using face detection library + Google Gemini API for personal organization. Camera continuously analyzes frames, detects unknown people, allows labeling, and recognizes known people with floating labels.

---

## 1. Setup & Dependencies

### Install Required Packages

- [x] Install face recognition library (face-api.js recommended for browser)
  - [x] Add `face-api.js` to package.json
  - [x] Download and include face detection models
- [x] Install Google Gemini SDK (`@google/generative-ai`)
- [x] Install IndexedDB wrapper (e.g., `idb` or `dexie`)
- [x] Add canvas manipulation utilities if needed

### Configure Environment

- [x] Add Gemini API key to environment variables
- [x] Create `.env.local` with `NEXT_PUBLIC_GEMINI_API_KEY`
- [x] Set up API route for Gemini calls if needed (to hide API key)

---

## 2. Data Storage (IndexedDB)

### Schema Design

- [x] Create IndexedDB database schema with stores:
  - [x] `people` store with fields:
    - `id` (unique identifier)
    - `name` (string)
    - `faceDescriptors` (array of face embeddings from 3-5 images)
    - `referenceImages` (array of base64 image data)
    - `dateAdded` (timestamp)
  - [x] `pendingUnknowns` store (temporary queue):
    - `id` (unique identifier)
    - `faceDescriptor` (embedding)
    - `croppedImage` (base64)
    - `detectionCount` (number)
    - `timestamp` (when first detected)

### Database Operations

- [x] Create database initialization function
- [x] Implement `addPerson(name, descriptors, images)` function
- [x] Implement `getAllPeople()` function
- [x] Implement `updatePerson(id, updates)` function
- [x] Implement `deletePerson(id)` function
- [x] Implement `addPendingUnknown(descriptor, image)` function
- [x] Implement `getPendingUnknowns()` function
- [x] Implement `updatePendingUnknownCount(id)` function
- [x] Implement `removePendingUnknown(id)` function
- [x] Implement `clearAllData()` function

---

## 3. Face Detection & Recognition Core

### Load Face Detection Models

- [x] Create model loading function (loads on component mount)
- [x] Load face detection model (SSD MobileNet or Tiny Face Detector)
- [x] Load face landmark model
- [x] Load face recognition model (for generating 128D descriptors)
- [x] Add loading state/spinner while models load

### Face Detection Pipeline

- [x] Create canvas element for frame capture (hidden)
- [x] Implement function to capture video frame to canvas every 500ms
- [x] Implement `detectFacesInFrame(canvas)` function
  - [x] Returns array of detected faces with:
    - Bounding box coordinates
    - Face descriptor (128D vector)
    - Detection confidence

### Face Recognition & Matching

- [x] Implement `findBestMatch(descriptor, knownPeople, threshold)` function
  - [x] Calculate Euclidean distance between descriptors
  - [x] Return best match if distance < threshold
  - [x] Return null if no match found
- [x] Create function to compare against all stored people
- [x] Handle multiple faces in single frame

---

## 4. Camera Page - Core Functionality

### Update Existing Camera Component

- [x] Keep existing camera start/stop functionality
- [x] Add face detection library initialization
- [x] Add state for detected faces: `detectedFaces: Array<{id, name?, bbox, isKnown}>`
- [x] Add state for settings: `{ confidenceThreshold: 0.6, detectionInterval: 500 }`

### Frame Analysis Loop

- [x] Create interval that runs every 500ms
- [x] In each interval:
  - [x] Capture current video frame to canvas
  - [x] Run face detection
  - [x] For each detected face:
    - [x] Generate face descriptor
    - [x] Check against known people with threshold
    - [x] If match found: update detectedFaces with name
    - [x] If no match: check if already in pending queue
    - [x] If new unknown: add to pending queue
- [x] Clear interval when camera stops or component unmounts

### Video Overlay - Floating Labels

- [x] Create overlay canvas/div positioned over video
- [x] For each known person in `detectedFaces`:
  - [x] Draw floating label near face with name
  - [x] Style: small, semi-transparent background, readable font
  - [x] Position slightly above face bounding box
- [x] Update labels in real-time as faces move
- [x] Handle multiple people with different labels

---

## 5. Unknown Person Notification System

### Notification Component

- [x] Create `UnknownPersonNotification` component
  - [x] Props: `croppedImage`, `detectionCount`, `onSubmit`, `onDismiss`
  - [x] Display cropped face image (reasonable size, e.g., 150x150px)
  - [x] Show detection counter: "Detected X times"
  - [x] Text input for name (with focus on mount)
  - [x] Submit button
  - [x] Optional dismiss/ignore button

### Notification Queue System

- [x] Create state for notification queue
- [x] Show only first notification from queue
- [x] When user submits name:
  - [x] Trigger auto-capture process (see section 6)
  - [x] Remove notification from queue
  - [x] Show next notification if queue not empty
- [x] When user dismisses:
  - [x] Remove from pending unknowns
  - [x] Show next notification

### Unknown Person Detection Logic

- [x] When unknown face detected:
  - [x] Check if similar descriptor already in pending unknowns (avoid duplicates)
  - [x] If exists: increment counter, update notification
  - [x] If new: add to pending unknowns and queue
  - [x] Crop face from frame using bounding box
  - [x] Store cropped image with descriptor

---

## 6. Auto-Capture for New Person

### Multi-Image Capture Process

- [x] When user submits name for unknown person:
  - [x] Show capture indicator ("Capturing profile... 1/5")
  - [x] Start capturing process
  - [x] Capture 3-5 images over 2-3 seconds (one every 500-750ms)
  - [x] For each capture:
    - [x] Detect face in current frame
    - [x] Extract face descriptor
    - [x] Store cropped face image
    - [x] Update progress indicator
  - [x] After all captures:
    - [x] Save person with name + all descriptors + images to IndexedDB
    - [x] Remove from pending unknowns
    - [x] Hide notification
    - [x] Show brief success toast (optional)

### Handle Capture Failures

- [x] If face not detected during capture sequence:
  - [x] Show warning: "Please stay in frame"
  - [x] Retry or extend capture time
- [x] If capture fails entirely:
  - [x] Show error message
  - [x] Save with available images only or cancel

---

## 7. People Management Panel

### Create Management Page/Panel

- [x] Create route/component: `/camera/manage` or side panel toggle
- [x] Layout: Grid or list view of all stored people

### Display Stored People

- [x] For each person, show card with:
  - [x] Name (editable inline or via modal)
  - [x] Primary reference image
  - [x] Date added
  - [x] Number of reference images stored
  - [x] Edit button
  - [x] Delete button

### Management Actions

- [x] Edit name functionality:
  - [x] Click to edit inline or open modal
  - [x] Update IndexedDB on save
- [x] Delete person functionality:
  - [x] Show confirmation dialog
  - [x] Remove from IndexedDB
  - [x] Update UI
- [x] Add "Clear All Data" button with strong confirmation
- [x] Show total count of stored people
- [ ] Search/filter functionality (optional, nice-to-have)

---

## 8. Settings Panel

### Create Settings Component

- [x] Settings panel/modal accessible from camera page
- [x] Configurable options:

### Confidence Threshold Slider

- [x] Slider component (range: 0.3 to 0.8, default: 0.6)
- [x] Label: "Recognition Sensitivity"
- [x] Show current value
- [x] Explanation text: "Lower = more lenient, Higher = more strict"
- [x] Save to localStorage on change
- [x] Load from localStorage on mount

### Detection Interval (Optional)

- [x] Dropdown or slider for frame analysis interval
- [x] Options: 250ms, 500ms, 1000ms, 2000ms
- [x] Show performance implications

### Other Settings

- [x] Toggle for showing/hiding floating labels
- [ ] Toggle for notification sounds (optional)
- [x] Debug mode toggle (show bounding boxes, confidence scores)

---

## 9. Google Gemini Integration (Hackathon Requirement)

### Determine Gemini Use Cases

Since face library handles core recognition, Gemini can provide:

#### Option A: Rich Unknown Person Descriptions

- [ ] When unknown person detected:
  - [ ] Send cropped face to Gemini
  - [ ] Request description: age estimate, gender, distinctive features, clothing
  - [ ] Display description in notification
  - [ ] Helps user remember who they're labeling

#### Option B: Scene Context Analysis

- [ ] Periodically (every 5-10 seconds):
  - [ ] Send full frame to Gemini
  - [ ] Request scene description: activities, context, objects
  - [ ] Display in a context panel
  - [ ] Show what people are doing

#### Option C: Uncertain Match Verification

- [ ] When confidence is medium (e.g., 0.5-0.6):
  - [ ] Send current face + stored reference images to Gemini
  - [ ] Ask: "Are these the same person?"
  - [ ] Use Gemini's judgment to confirm or reject match

#### Implementation Tasks

- [ ] Choose primary Gemini use case(s) based on demo impact
- [ ] Create Gemini API utility functions
- [ ] Implement chosen use case(s)
- [ ] Add loading states for Gemini requests
- [ ] Handle API errors gracefully
- [ ] Consider rate limiting/throttling

---

## 10. UI/UX Polish

### Camera Page Layout

- [ ] Position notification panel on side (right or left)
- [ ] Ensure video feed is prominent and large
- [ ] Add settings icon/button (top corner)
- [ ] Add link to management panel
- [ ] Responsive design for different screen sizes

### Visual Feedback

- [ ] Loading spinner while face models load
- [ ] Status indicator: "Detection Active" / "Detection Paused"
- [ ] Success toast when new person added
- [ ] Error messages styled consistently
- [ ] Smooth transitions for notifications appearing/disappearing

### Accessibility

- [ ] Keyboard navigation for name input
- [ ] Enter key to submit name
- [ ] ESC key to dismiss notification
- [ ] Proper ARIA labels
- [ ] Focus management

---

## 11. Error Handling & Edge Cases

### Camera Access

- [ ] Handle camera permission denied
- [ ] Handle no camera available
- [ ] Handle camera disconnected mid-session

### Face Detection

- [ ] Handle no faces detected in frame
- [ ] Handle very small/far faces (minimum size threshold)
- [ ] Handle partially visible faces
- [ ] Handle poor lighting conditions

### Storage

- [ ] Handle IndexedDB quota exceeded
- [ ] Handle storage unavailable in browser
- [ ] Provide warning when nearing storage limits

### API Errors

- [ ] Handle Gemini API rate limits
- [ ] Handle network errors
- [ ] Handle invalid API key
- [ ] Show user-friendly error messages

---

## 12. Performance Optimization

### Memory Management

- [ ] Limit number of stored reference images per person
- [ ] Compress stored images (reasonable quality vs. size)
- [ ] Clean up canvas contexts properly
- [ ] Avoid memory leaks in interval/event handlers

### Computational Efficiency

- [ ] Use lighter face detection model for real-time (Tiny Face Detector)
- [ ] Debounce/throttle expensive operations
- [ ] Only process visible video area
- [ ] Skip detection if video paused or tab inactive

### Storage Optimization

- [ ] Compress face descriptors if possible
- [ ] Use appropriate image format (WebP or JPEG)
- [ ] Set reasonable image dimensions for storage

---

## 13. Testing & Debug Tools

### Debug Mode

- [ ] Add debug toggle to show:
  - [ ] Face bounding boxes
  - [ ] Detection confidence scores
  - [ ] Descriptor distances
  - [ ] Frame processing time
  - [ ] FPS counter

### Test Scenarios

- [ ] Test with 0 people in frame
- [ ] Test with 1 person in frame
- [ ] Test with multiple people simultaneously
- [ ] Test with same person leaving and re-entering
- [ ] Test with rapid succession of different people
- [ ] Test with poor lighting
- [ ] Test with side profiles / non-frontal faces
- [ ] Test with similar-looking people
- [ ] Test storage limits (add many people)

---

## 14. Demo Preparation (Hackathon)

### Demo Script

- [ ] Prepare clear demo flow:
  1. Show camera activation
  2. Demonstrate unknown person detection + labeling
  3. Show auto-capture process with progress
  4. Show recognition of known person with label
  5. Demo multiple people
  6. Show management panel
  7. Show settings customization
  8. Highlight Gemini integration
  9. Show open source code

### Demo Environment

- [ ] Test on demo machine/browser
- [ ] Ensure camera and lighting work well
- [ ] Have test subjects ready (or use photos/videos as fallback)
- [ ] Prepare fallback if live demo fails (video recording)

### Documentation

- [ ] Update README.md with:
  - [ ] Project description
  - [ ] Setup instructions
  - [ ] Gemini API key setup
  - [ ] Usage guide
  - [ ] Architecture overview
  - [ ] Screenshots/GIFs
  - [ ] License (open source requirement)
- [ ] Code comments for key functions
- [ ] Architecture diagram (optional but impressive)

### Video Submission

- [ ] Record 1-minute demo video
- [ ] Show all key features
- [ ] Explain problem and solution
- [ ] Upload to YouTube/Loom
- [ ] Submit to hackathon form

---

## 15. Open Source Requirements

### Licensing

- [ ] Choose appropriate open source license (MIT, Apache 2.0, etc.)
- [ ] Add LICENSE file to repository
- [ ] Include license headers in source files if required

### Code Quality

- [ ] Remove any hardcoded API keys (use env vars)
- [ ] Clean up commented-out code
- [ ] Consistent code formatting (Prettier)
- [ ] Fix all linter errors
- [ ] Remove console.logs or use proper logging

### Repository

- [ ] Push all code to GitHub/GitLab
- [ ] Make repository public
- [ ] Add .gitignore for node_modules, .env, etc.
- [ ] Include all necessary files for others to run

---

## 16. Nice-to-Have Features (Time Permitting)

- [ ] Export/import person database as JSON
- [ ] Notification sound when unknown person detected
- [ ] Ability to add notes/tags to people
- [ ] View thumbnails of multiple reference images per person
- [ ] "Retrain" button to add more reference images to existing person
- [ ] Statistics dashboard (not historical, but current session stats)
- [ ] Dark mode support
- [ ] Keyboard shortcuts
- [ ] Multiple camera selection (front/back on mobile)
- [ ] Confidence indicator on floating labels
- [ ] Animated transitions for labels

---

## Priority Levels

### Phase 1 - Core MVP (Must Have)

- Camera with face detection
- Unknown person detection + notification
- Simple labeling (single image)
- Basic recognition with floating labels
- IndexedDB storage
- Basic management panel

### Phase 2 - Enhanced Recognition (Should Have)

- Auto-capture 3-5 images
- Confidence threshold slider
- Queue system for multiple unknowns
- Detection counter
- Better error handling

### Phase 3 - Gemini Integration (Must Have for Hackathon)

- Implement chosen Gemini use case
- Polish integration for demo
- Showcase multimodal capabilities

### Phase 4 - Polish & Demo Prep (Should Have)

- UI/UX improvements
- Settings panel
- Management panel polish
- Documentation
- Demo video

---

## Progress Tracking

**Started:** [Date]
**Target Completion:** Sunday, October 19, 2025
**Status:** Not Started

### Milestones

- [ ] Phase 1 Complete (Core MVP)
- [ ] Phase 2 Complete (Enhanced Recognition)
- [ ] Phase 3 Complete (Gemini Integration)
- [ ] Phase 4 Complete (Demo Ready)
- [ ] Video Submitted
- [ ] Presented to Judges

---

## Notes & Decisions

- Using face-api.js for face detection and recognition
- IndexedDB via `idb` or `dexie` library
- 500ms detection interval for performance balance
- 0.6 default confidence threshold (adjustable)
- 3-5 reference images captured over 2-3 seconds
- Real-time only, no historical tracking
- Gemini use case: [To be decided - see section 9]

---

## Resources

- Face-api.js docs: https://github.com/justadudewhohacks/face-api.js
- Gemini API docs: https://ai.google.dev/docs
- IndexedDB guide: https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API
- Hackathon submission form: [Link from event details]

---

**Last Updated:** [Date]
