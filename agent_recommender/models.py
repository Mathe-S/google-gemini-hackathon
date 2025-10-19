"""Pydantic models for Agent Recommender service."""
from typing import List, Optional
from pydantic import BaseModel, Field


class Agent(BaseModel):
    """Represents an AI agent from AgentVerse."""
    name: str
    description: str
    address: Optional[str] = None
    rating: Optional[float] = None
    relevance: str = Field(description="Why this agent is relevant to the conversation")


class AgentRecommendation(BaseModel):
    """Response model for agent recommendations."""
    topic_detected: str = Field(description="The main topic or need detected in the conversation")
    agents_needed: bool = Field(description="Whether specialized agents are needed")
    recommended_agents: List[Agent] = Field(default_factory=list)
    confidence: float = Field(default=0.0, ge=0.0, le=1.0, description="Confidence in recommendations")


class ConversationInput(BaseModel):
    """Input model for conversation analysis."""
    text: str = Field(description="The conversation text to analyze")
    context: Optional[str] = Field(None, description="Additional context about the meeting")
    max_agents: int = Field(default=5, ge=1, le=10, description="Maximum number of agents to recommend")


class TranscriptionChunk(BaseModel):
    """Real-time transcription chunk from video meeting."""
    speaker: Optional[str] = None
    text: str
    timestamp: Optional[float] = None
    is_final: bool = True
