# Quick Start Guide

Get up and running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- pnpm installed (`npm install -g pnpm`)
- PostgreSQL running locally
- Google Gemini API key

## Step-by-Step Setup

### 1. Install Dependencies

```bash
# Install frontend dependencies
pnpm install

# Install Python dependencies (optional - for agent recommender)
cd agent_recommender
pip install -r requirements.txt
cd ..
```

### 2. Configure Environment

```bash
# Copy environment file
cp .env.example .env
```

Edit `.env` and add your keys:
```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/meeting-assistant"
NEXT_PUBLIC_GEMINI_API_KEY="your-gemini-api-key-here"
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."
NEXT_PUBLIC_WEBSITE_URL="http://localhost:3000"
```

### 3. Set Up Database

```bash
pnpm db:push
```

### 4. Download Face Recognition Models

**Mac/Linux:**
```bash
bash scripts/download-models.sh
```

**Windows:**
```powershell
.\scripts\download-models.ps1
```

### 5. Start the Application

```bash
pnpm dev
```

Open `http://localhost:3000` in your browser!

## Getting API Keys

### Google Gemini API Key
1. Go to https://ai.google.dev/
2. Click "Get API Key"
3. Create a new project or select existing
4. Copy your API key

### Clerk Authentication
1. Go to https://clerk.com/
2. Sign up for free account
3. Create a new application
4. Copy the publishable key and secret key from the dashboard

## Testing Translation

1. Go to `/camera` page
2. Start a meeting
3. Enable transcription (microphone icon)
4. Open Transcript Panel (right sidebar)
5. Select target language (e.g., Spanish)
6. Click "Translate" button
7. Speak into your microphone
8. Watch the translation appear in real-time!

## Common Issues

### "Cannot connect to database"
- Make sure PostgreSQL is running
- Check your DATABASE_URL in `.env`
- Try: `pnpm db:push` again

### "Gemini API error"
- Verify your API key is correct
- Check you have API quota remaining
- Ensure key is in `NEXT_PUBLIC_GEMINI_API_KEY`

### "Face recognition not working"
- Run the download-models script
- Check `/public/models/` folder exists
- Refresh the browser

## Next Steps

- Read the full [README.md](./README.md) for detailed documentation
- Check out the [submission.md](./submission.md) for project details
- Explore the codebase in `/src`

## Need Help?

- Check browser console for errors
- Look at terminal output for server errors
- Open an issue on GitHub
