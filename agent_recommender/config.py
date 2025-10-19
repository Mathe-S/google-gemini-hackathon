"""Configuration management for Agent Recommender service."""
import os
from typing import Optional
from dotenv import load_dotenv

load_dotenv()


class Config:
    """Application configuration."""
    
    # ASI:One Configuration
    ASI_ONE_API_KEY: str = os.getenv("ASI_ONE_API_KEY", "")
    ASI_ONE_BASE_URL: str = os.getenv("ASI_ONE_BASE_URL", "https://api.asi1.ai/v1")
    ASI_ONE_MODEL: str = os.getenv("ASI_ONE_MODEL", "asi1-agentic")
    
    # AgentVerse Configuration
    AGENTVERSE_BASE_URL: str = os.getenv("AGENTVERSE_BASE_URL", "https://agentverse.ai/v1")
    
    # Server Configuration
    HOST: str = os.getenv("HOST", "0.0.0.0")
    PORT: int = int(os.getenv("PORT", "8001"))
    
    @classmethod
    def validate(cls) -> None:
        """Validate required configuration."""
        if not cls.ASI_ONE_API_KEY:
            raise ValueError("ASI_ONE_API_KEY is required")


config = Config()
