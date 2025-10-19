@echo off
REM Quick start script for Agent Recommender service (Windows)

echo 🚀 Starting Agent Recommender Service
echo ======================================
echo.

REM Check if .env exists
if not exist .env (
    echo ⚠️  .env file not found. Creating from example...
    copy .env.example .env
    echo ✅ Created .env file
    echo ⚠️  Please edit .env and add your ASI_ONE_API_KEY
    echo.
    pause
    exit /b 1
)

REM Check if virtual environment exists
if not exist venv (
    echo 📦 Creating virtual environment...
    python -m venv venv
    echo ✅ Virtual environment created
    echo.
)

REM Activate virtual environment
echo 🔧 Activating virtual environment...
call venv\Scripts\activate.bat

REM Install dependencies
echo 📥 Installing dependencies...
pip install -r requirements.txt --quiet

echo.
echo ✅ Setup complete!
echo.
echo 🌐 Starting server on http://localhost:8001
echo 📡 WebSocket available at ws://localhost:8001/ws/transcription
echo.
echo Press Ctrl+C to stop
echo.

REM Start the service
python main.py
