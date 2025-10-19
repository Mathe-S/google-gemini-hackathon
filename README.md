# Google Gemini Hackathon - AI Meeting Assistant

An intelligent meeting assistant powered by Google Gemini AI, featuring real-time transcription, translation, action item extraction, and agent recommendations.

## 🚀 Features

- **Real-time Transcription**: Live speech-to-text with Gemini AI
- **Multi-language Translation**: Translate transcripts to 11+ languages using Gemini
- **Action Item Extraction**: Automatically detect and track action items and decisions
- **Face Recognition**: Identify meeting participants using face-api.js
- **Agent Recommendations**: Get AI agent suggestions using ASI:One and AgentVerse
- **Meeting Intelligence**: Export summaries, email reports, and copy to clipboard
- **Telegram Integration**: Receive meeting notifications and summaries

## 📋 Prerequisites

- **Node.js** 18+ and **pnpm** (or npm)
- **Python** 3.8+ (for Agent Recommender service)
- **PostgreSQL** database
- **Google Gemini API Key** ([Get one here](https://ai.google.dev/))
- **Clerk Account** for authentication ([Sign up](https://clerk.com/))
- **Oracle Database** (optional, for Agent Recommender)

## 🛠️ Installation

### 1. Clone the Repository

```bash
git clone <repository-url>
cd google-gemini-hackathon
```

### 2. Install Frontend Dependencies

```bash
pnpm install
# or
npm install
```

### 3. Install Agent Recommender Dependencies

```bash
cd agent_recommender
pip install -r requirements.txt
# or
python -m pip install -r requirements.txt
cd ..
```

### 4. Set Up Environment Variables

#### Frontend (.env)

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

**Required variables:**
```env
# Database
DATABASE_URL="postgresql://postgres:password@localhost:5432/meeting-assistant"

# Google Gemini API
NEXT_PUBLIC_GEMINI_API_KEY="your-gemini-api-key"

# Clerk Authentication
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="pk_test_..."
CLERK_SECRET_KEY="sk_test_..."

# Website URL
NEXT_PUBLIC_WEBSITE_URL="http://localhost:3000"
```

**Optional variables:**
```env
# Google Cloud Storage (for Telegram media)
GOOGLE_CLOUD_STORAGE_BUCKET="your-bucket"
GOOGLE_CLOUD_PROJECT_ID="your-project-id"
GOOGLE_CLOUD_STORAGE_CREDENTIALS='{"type":"service_account",...}'

# Telegram Bot
TELEGRAM_BOT_TOKEN="your-bot-token"
```

#### Agent Recommender (agent_recommender/.env)

Copy `agent_recommender/.env.example` to `agent_recommender/.env`:

```bash
cd agent_recommender
cp .env.example .env
cd ..
```

**Required variables:**
```env
# ASI:One API
ASI_ONE_API_KEY=your_asi_one_api_key
ASI_ONE_BASE_URL=https://api.asi1.ai/v1
ASI_ONE_MODEL=asi1-fast

# Server
HOST=0.0.0.0
PORT=8001
```

**Optional (Oracle Database):**
```env
ORACLE_USER=your_username
ORACLE_PASSWORD=your_password
ORACLE_DSN=your_dsn
ORACLE_WALLET_LOCATION=./wallet
```

### 5. Set Up Database

```bash
# Generate database schema
pnpm db:generate

# Push schema to database
pnpm db:push
```

### 6. Download Face Recognition Models

```bash
# On Unix/Mac
bash scripts/download-models.sh

# On Windows (PowerShell)
.\scripts\download-models.ps1
```

## 🚀 Running the Application

### Development Mode

**Terminal 1 - Frontend:**
```bash
pnpm dev
```
Frontend will run on `http://localhost:3000`

**Terminal 2 - Agent Recommender (Optional):**
```bash
cd agent_recommender
python main.py
# or
uvicorn main:app --reload --host 0.0.0.0 --port 8001
```
Agent Recommender will run on `http://localhost:8001`

### Production Mode

```bash
# Build frontend
pnpm build

# Start frontend
pnpm start

# Start Agent Recommender
cd agent_recommender
uvicorn main:app --host 0.0.0.0 --port 8001
```

## 📖 Usage

### Starting a Meeting

1. Navigate to `http://localhost:3000`
2. Sign in with Clerk
3. Click "Start Meeting" or go to `/camera`
4. Allow camera and microphone permissions
5. Share the peer ID with other participants

### Using Translation

1. Start a meeting and enable transcription
2. Open the Transcript Panel (right sidebar)
3. Select target language from dropdown
4. Click "Translate" button
5. All transcript text will be translated in real-time

### Action Items & Decisions

- Action items and decisions are automatically extracted from the transcript
- View them in the header dropdown
- Export as text, email, or copy to clipboard

### Agent Recommendations

- The system analyzes meeting content
- Suggests relevant AI agents from AgentVerse
- View recommendations in the sidebar

## 🏗️ Project Structure

```
.
├── src/
│   ├── app/              # Next.js app router pages
│   ├── components/       # React components
│   ├── hooks/           # Custom React hooks
│   ├── lib/             # Utility libraries
│   ├── server/          # tRPC server & API routes
│   └── styles/          # Global styles
├── agent_recommender/   # Python FastAPI service
│   ├── main.py         # FastAPI app
│   ├── asi_one_client.py
│   ├── agentverse_client.py
│   └── requirements.txt
├── public/             # Static assets
└── prisma/            # Database schema
```

## 🔧 Tech Stack

### Frontend
- **Next.js 15** - React framework
- **TypeScript** - Type safety
- **Tailwind CSS** - Styling
- **tRPC** - Type-safe APIs
- **Drizzle ORM** - Database ORM
- **Clerk** - Authentication
- **PeerJS** - WebRTC for video calls
- **face-api.js** - Face recognition

### Backend
- **Google Gemini 2.0** - AI model for transcription, translation, and analysis
- **FastAPI** - Python web framework
- **ASI:One** - Agent recommendation
- **AgentVerse** - Agent marketplace
- **Oracle Database** - Optional storage

## 🧪 Development Scripts

```bash
# Run development server with Turbopack
pnpm dev

# Type checking
pnpm typecheck

# Linting
pnpm lint
pnpm lint:fix

# Formatting
pnpm format:check
pnpm format:write

# Database
pnpm db:generate    # Generate migrations
pnpm db:push        # Push schema to DB
pnpm db:studio      # Open Drizzle Studio

# Build for production
pnpm build
pnpm start
```

## 🐛 Troubleshooting

### Translation not working
- Ensure `NEXT_PUBLIC_GEMINI_API_KEY` is set correctly
- Check browser console for errors
- Verify Gemini API quota

### Face recognition not loading
- Run `scripts/download-models.sh` to download models
- Check that `/public/models/` directory exists

### Database connection issues
- Verify PostgreSQL is running
- Check `DATABASE_URL` in `.env`
- Run `pnpm db:push` to sync schema

### Agent Recommender not starting
- Install Python dependencies: `pip install -r agent_recommender/requirements.txt`
- Check `ASI_ONE_API_KEY` in `agent_recommender/.env`
- Verify port 8001 is available

## 📝 License

MIT License - see LICENSE file for details

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## 📧 Support

For issues and questions, please open an issue on GitHub.
