#!/bin/bash

# Quick start script for Agent Recommender service

echo "🚀 Starting Agent Recommender Service"
echo "======================================"
echo ""

# Check if .env exists
if [ ! -f .env ]; then
    echo "⚠️  .env file not found. Creating from example..."
    cp .env.example .env
    echo "✅ Created .env file"
    echo "⚠️  Please edit .env and add your ASI_ONE_API_KEY"
    echo ""
    exit 1
fi

# Check if ASI_ONE_API_KEY is set
if ! grep -q "ASI_ONE_API_KEY=.*[^[:space:]]" .env; then
    echo "❌ ASI_ONE_API_KEY not set in .env file"
    echo "Please edit .env and add your API key"
    echo ""
    exit 1
fi

# Check if virtual environment exists
if [ ! -d "venv" ]; then
    echo "📦 Creating virtual environment..."
    python -m venv venv
    echo "✅ Virtual environment created"
    echo ""
fi

# Activate virtual environment
echo "🔧 Activating virtual environment..."
source venv/bin/activate || source venv/Scripts/activate

# Install dependencies
echo "📥 Installing dependencies..."
pip install -r requirements.txt --quiet

echo ""
echo "✅ Setup complete!"
echo ""
echo "🌐 Starting server on http://localhost:8001"
echo "📡 WebSocket available at ws://localhost:8001/ws/transcription"
echo ""
echo "Press Ctrl+C to stop"
echo ""

# Start the service
python main.py
