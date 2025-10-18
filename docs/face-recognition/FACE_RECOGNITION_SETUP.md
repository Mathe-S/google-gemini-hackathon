# Face Recognition System Setup Guide

## Overview

Task 3 (Face Detection & Recognition Core) has been successfully implemented! The system now includes:

- ✅ Face detection using face-api.js
- ✅ Real-time face recognition
- ✅ IndexedDB storage for known people and unknown faces
- ✅ Automatic unknown face tracking
- ✅ Live camera feed with overlay

## Architecture

### Core Modules

1. **`src/lib/face-detection.ts`** - Low-level face detection API
   - Model loading and initialization
   - Face detection in images/video
   - Face descriptor extraction
   - Distance calculation and matching
   - Drawing utilities

2. **`src/lib/face-database.ts`** - IndexedDB storage layer
   - Person storage (known people with face descriptors)
   - Pending unknowns tracking
   - CRUD operations
   - Database statistics

3. **`src/lib/face-recognition-manager.ts`** - High-level recognition API
   - Face recognition pipeline
   - Automatic unknown processing
   - Recognition statistics
   - Result formatting

4. **`src/app/camera/page.tsx`** - Camera UI with live recognition
   - Real-time video feed
   - Face detection overlay
   - Statistics display
   - Camera controls

## Setup Instructions

### 1. Install Dependencies

Dependencies have already been installed:
- `face-api.js` - Face detection and recognition
- `@google/generative-ai` - For future Gemini integration
- `idb` - IndexedDB wrapper

### 2. Download Model Files

The face detection models need to be downloaded. Run the provided script:

```bash
./scripts/download-models.sh
```

This will download the following models to `public/models/`:
- SSD MobileNet V1 (face detection)
- Face Landmark 68 (facial landmarks)
- Face Recognition (128D descriptors)

**Manual Download (if script doesn't work):**

```bash
cd public/models
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/ssd_mobilenetv1_model-shard1
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_landmark_68_model-shard1
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-weights_manifest.json
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard1
curl -LO https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights/face_recognition_model-shard2
```

### 3. Start the Development Server

```bash
pnpm dev
```

### 4. Access the Camera Page

Navigate to: `http://localhost:3000/camera`

## How It Works

### Face Detection Pipeline

1. **Model Loading** (on page load)
   - Loads 3 neural network models
   - Takes 2-5 seconds depending on connection

2. **Camera Initialization**
   - Requests camera permissions
   - Starts video stream
   - Begins detection loop

3. **Detection Loop** (every 500ms)
   - Captures current video frame
   - Runs face detection
   - Extracts 128D face descriptors
   - Matches against known people
   - Processes unknown faces
   - Draws overlay with labels

### Face Recognition

**For each detected face:**
1. Extract face descriptor (128D vector)
2. Compare against all known people in database
3. If match found (distance < 0.6): Label as known person
4. If no match: Label as unknown and track

**Unknown Face Tracking:**
- Unknown faces are grouped by similarity
- Detection count is incremented for each appearance
- Can later be labeled and converted to known people

### Database Schema

**People Store:**
```typescript
{
  id: string
  name: string
  faceDescriptors: number[][] // Multiple samples for better accuracy
  referenceImages: string[]   // Base64 images
  dateAdded: number
  lastSeen?: number
}
```

**Pending Unknowns Store:**
```typescript
{
  id: string
  faceDescriptor: number[]
  croppedImage: string
  detectionCount: number
  firstSeen: number
  lastSeen: number
}
```

## API Reference

### Face Detection Module

```typescript
import { 
  loadFaceDetectionModels, 
  detectFaces, 
  extractFaceImage,
  findBestMatch,
  drawFaceBoxes
} from '~/lib/face-detection';

// Load models (call once at startup)
await loadFaceDetectionModels();

// Detect faces
const faces = await detectFaces(videoElement, {
  minConfidence: 0.5,
  maxFaces: 10
});

// Extract face image
const faceImage = extractFaceImage(videoElement, faces[0].bbox);

// Find best match
const match = findBestMatch(
  descriptor,
  knownDescriptors,
  0.6 // threshold
);
```

### Face Database Module

```typescript
import { 
  initDatabase,
  addPerson,
  getAllPeople,
  updatePerson,
  deletePerson,
  addPendingUnknown,
  getPendingUnknowns
} from '~/lib/face-database';

// Initialize database
await initDatabase();

// Add a known person
const person = await addPerson(
  "John Doe",
  [descriptor1, descriptor2], // Multiple samples
  [image1, image2]
);

// Get all people
const people = await getAllPeople();

// Add unknown face
await addPendingUnknown(descriptor, croppedImage);
```

### Face Recognition Manager

```typescript
import { 
  recognizeAndProcessFaces,
  getRecognitionStats,
  formatRecognitionResult
} from '~/lib/face-recognition-manager';

// Recognize faces (high-level API)
const results = await recognizeAndProcessFaces(videoElement, {
  detectionMinConfidence: 0.5,
  matchThreshold: 0.6,
  maxFaces: 10
});

// Get statistics
const stats = getRecognitionStats(results);
console.log(`Found ${stats.knownFaces} known, ${stats.unknownFaces} unknown`);

// Format result for display
const label = formatRecognitionResult(results[0]);
```

## Configuration

### Detection Settings

Adjust these values in the camera page or pass as options:

- **`detectionMinConfidence`** (default: 0.5)
  - Minimum confidence for face detection
  - Lower = more faces detected, more false positives
  - Range: 0-1

- **`matchThreshold`** (default: 0.6)
  - Maximum distance for face matching
  - Lower = stricter matching, fewer false positives
  - Range: 0-1

- **`unknownThreshold`** (default: 0.4)
  - Distance threshold for grouping unknown faces
  - Lower = stricter grouping
  - Range: 0-1

- **`detectionInterval`** (default: 500ms)
  - Time between detection runs
  - Lower = more responsive, more CPU usage

## Performance Tips

1. **Detection Interval**: Increase to 1000ms for slower devices
2. **Max Faces**: Reduce if processing is slow
3. **Confidence Threshold**: Increase to 0.6-0.7 to reduce false detections
4. **Video Resolution**: Consider reducing to 640x480 for better performance

## Next Steps

The following features from the TODO are ready to be implemented:

1. **Add Person UI** - Form to capture and label unknown faces
2. **People Management** - View/edit/delete known people
3. **Gemini Integration** - Use AI for person descriptions
4. **Settings Panel** - UI for adjusting detection parameters
5. **Statistics Dashboard** - Detailed analytics

## Troubleshooting

### Models not loading
- Check that model files are in `public/models/`
- Check browser console for detailed error messages
- Verify file names match exactly

### Camera not starting
- Grant camera permissions in browser
- Check that no other app is using the camera
- Try a different browser

### Poor recognition accuracy
- Add more face samples per person (3-5 recommended)
- Adjust `matchThreshold` (try 0.5 for stricter matching)
- Ensure good lighting conditions

### High CPU usage
- Increase `detectionInterval` to 1000ms or higher
- Reduce video resolution
- Reduce `maxFaces` limit

### IndexedDB errors
- Check browser console
- Try clearing site data and refreshing
- Some browsers have strict storage quotas

## Browser Compatibility

- ✅ Chrome 80+
- ✅ Firefox 75+
- ✅ Edge 80+
- ✅ Safari 14+
- ❌ Internet Explorer (not supported)

## Technical Details

**Face Detection Model:** SSD MobileNet V1
- Fast, lightweight
- ~2.4MB model size
- Real-time performance

**Face Recognition Model:** FaceNet-inspired
- 128-dimensional embeddings
- Euclidean distance matching
- ~6.2MB model size

**Storage:** IndexedDB
- Client-side storage
- No server required
- Persistent across sessions

## Security & Privacy

⚠️ **Important Privacy Notes:**

- All processing happens locally in the browser
- No face data is sent to external servers
- Face descriptors and images are stored in browser storage
- Users should be informed before capturing their faces
- Consider implementing data deletion/export features
- Be aware of GDPR/privacy law requirements

## Credits

- **face-api.js** by Vincent Mühler
- **Models** from TensorFlow.js face detection
- Based on Google Gemini Hackathon project

