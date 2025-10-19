# Setup Checklist

Use this checklist to ensure your development environment is properly configured.

## ✅ Initial Setup

- [ ] **Node.js 18+** installed
  ```bash
  node --version  # Should be v18.x.x or higher
  ```

- [ ] **pnpm** installed
  ```bash
  pnpm --version
  # If not installed: npm install -g pnpm
  ```

- [ ] **PostgreSQL** running
  ```bash
  # Check if PostgreSQL is running
  psql --version
  ```

- [ ] **Python 3.8+** installed (optional, for agent recommender)
  ```bash
  python --version  # or python3 --version
  ```

## ✅ Project Setup

- [ ] **Clone repository**
  ```bash
  git clone <repository-url>
  cd google-gemini-hackathon
  ```

- [ ] **Install dependencies**
  ```bash
  pnpm install
  ```

- [ ] **Copy environment file**
  ```bash
  cp .env.example .env
  ```

- [ ] **Configure .env file** with your API keys:
  - [ ] `DATABASE_URL` - PostgreSQL connection string
  - [ ] `NEXT_PUBLIC_GEMINI_API_KEY` - From https://ai.google.dev/
  - [ ] `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` - From https://clerk.com/
  - [ ] `CLERK_SECRET_KEY` - From https://clerk.com/
  - [ ] `NEXT_PUBLIC_WEBSITE_URL` - Set to `http://localhost:3000`

- [ ] **Set up database**
  ```bash
  pnpm db:push
  ```

- [ ] **Download face recognition models**
  ```bash
  # Mac/Linux
  bash scripts/download-models.sh
  
  # Windows
  .\scripts\download-models.ps1
  ```

- [ ] **Verify setup**
  ```bash
  pnpm verify
  ```

## ✅ Optional: Agent Recommender

- [ ] **Install Python dependencies**
  ```bash
  cd agent_recommender
  pip install -r requirements.txt
  cd ..
  ```

- [ ] **Configure agent_recommender/.env**
  ```bash
  cd agent_recommender
  cp .env.example .env
  # Edit .env and add ASI_ONE_API_KEY
  cd ..
  ```

## ✅ Run the Application

- [ ] **Start development server**
  ```bash
  pnpm dev
  ```

- [ ] **Open browser** to http://localhost:3000

- [ ] **Sign in** with Clerk

- [ ] **Test basic functionality**:
  - [ ] Can access `/camera` page
  - [ ] Camera and microphone permissions work
  - [ ] Can start transcription
  - [ ] Can see transcript in right panel

## ✅ Test Translation Feature

- [ ] **Start a meeting** at `/camera`
- [ ] **Enable transcription** (microphone icon)
- [ ] **Open Transcript Panel** (right sidebar)
- [ ] **Select target language** (e.g., Spanish)
- [ ] **Click "Translate" button**
- [ ] **Speak into microphone**
- [ ] **Verify translation appears** in real-time

## ✅ Troubleshooting

If something doesn't work:

1. **Check browser console** (F12) for errors
2. **Check terminal** for server errors
3. **Verify all environment variables** are set
4. **Run verification script**: `pnpm verify`
5. **Check database connection**: `pnpm db:studio`
6. **Restart development server**

## 🎉 You're Ready!

Once all items are checked, you're ready to develop and contribute to the project!

## Need Help?

- See [README.md](./README.md) for detailed documentation
- See [QUICKSTART.md](./QUICKSTART.md) for quick setup guide
- Check the troubleshooting section in README.md
- Open an issue on GitHub
