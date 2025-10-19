"""Configuration settings loaded from environment variables."""
import os
from dotenv import load_dotenv

load_dotenv()

class Config:
    # ASI:One API Configuration
    ASI_ONE_API_KEY: str = os.getenv("ASI_ONE_API_KEY", "")
    ASI_ONE_BASE_URL: str = os.getenv("ASI_ONE_BASE_URL", "https://api.asi1.ai/v1")
    ASI_ONE_MODEL: str = os.getenv("ASI_ONE_MODEL", "asi1-fast")
    ASI_ONE_AGENTIC_MODEL: str = os.getenv("ASI_ONE_AGENTIC_MODEL", "asi1-fast-agentic")
    
    # AgentVerse Configuration (deprecated - kept for compatibility)
    AGENTVERSE_BASE_URL: str = os.getenv("AGENTVERSE_BASE_URL", "https://agentverse.ai/v1")  # Add this
    
    # Server Configuration
    PORT: int = int(os.getenv("PORT", "8001"))
    HOST: str = os.getenv("HOST", "0.0.0.0")
    
    # Timeouts (extended for demo to cache more agents)
    ANALYSIS_TIMEOUT: int = int(os.getenv("ANALYSIS_TIMEOUT", "120"))
    AGENTIC_TIMEOUT: int = int(os.getenv("AGENTIC_TIMEOUT", "180"))  # Extended to 120s for thorough agent discovery
    
    # AI Fallback Configuration
    USE_AI_FALLBACK: bool = os.getenv("USE_AI_FALLBACK", "true").lower() == "true"
    USE_AGENTIC_FOR_DISCOVERY: bool = os.getenv("USE_AGENTIC_FOR_DISCOVERY", "true").lower() == "true"
    MIN_TEXT_LENGTH_FOR_AI: int = int(os.getenv("MIN_TEXT_LENGTH_FOR_AI", "150"))  # Minimum chars before using AI (paragraph-level)

config = Config()