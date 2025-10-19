@echo off
echo ========================================
echo   Agent Recommender Service Starter
echo ========================================
echo.

REM Check if .env exists
if not exist .env (
    echo [1/4] Creating .env file...
    copy .env.example .env
    echo.
    echo ⚠️  IMPORTANT: Edit .env and add your ASI_ONE_API_KEY
    echo.
    echo Press any key to open .env in notepad...
    pause >nul
    notepad .env
    echo.
    echo After adding your API key, press any key to continue...
    pause >nul
)

echo [2/4] Checking Python installation...
python --version >nul 2>&1
if errorlevel 1 (
    echo ❌ Python not found! Please install Python 3.8 or higher.
    pause
    exit /b 1
)
echo ✅ Python found
echo.

echo [3/4] Installing dependencies...
pip install -r requirements.txt --quiet
if errorlevel 1 (
    echo ❌ Failed to install dependencies
    pause
    exit /b 1
)
echo ✅ Dependencies installed
echo.

echo [4/4] Starting Agent Recommender Service...
echo.
echo 🚀 Service will start on http://localhost:8001
echo.
echo Keep this window open while using the service.
echo Press Ctrl+C to stop the service.
echo.
echo ========================================
echo.

python main.py
