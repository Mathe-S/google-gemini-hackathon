"""FastAPI server for Agent Recommender service."""
from fastapi import FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import json
from typing import List

from config import config
from models import ConversationInput, AgentRecommendation, TranscriptionChunk
from agent_service import agent_service
from asi_one_client import asi_one_client
from agentverse_client import agentverse_client


# Lifespan context manager for startup/shutdown
@asynccontextmanager
async def lifespan(app: FastAPI):
    """Manage application lifespan."""
    # Startup
    print(f"🚀 Agent Recommender Service starting on {config.HOST}:{config.PORT}")
    print(f"📡 ASI:One Model: {config.ASI_ONE_MODEL}")
    print(f"🔍 AgentVerse URL: {config.AGENTVERSE_BASE_URL}")
    
    # Initialize Oracle storage
    await asi_one_client._initialize_storage()
    
    yield
    
    # Shutdown
    await asi_one_client.close()
    await agentverse_client.close()
    print("👋 Agent Recommender Service shutting down")


# Create FastAPI app
app = FastAPI(
    title="Agent Recommender Service",
    description="Real-time meeting agent recommendation using ASI:One and AgentVerse",
    version="1.0.0",
    lifespan=lifespan
)

# CORS middleware for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Configure appropriately for production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Connection manager for WebSocket
class ConnectionManager:
    """Manage WebSocket connections for real-time updates."""
    
    def __init__(self):
        self.active_connections: List[WebSocket] = []
    
    async def connect(self, websocket: WebSocket):
        await websocket.accept()
        self.active_connections.append(websocket)
    
    def disconnect(self, websocket: WebSocket):
        self.active_connections.remove(websocket)
    
    async def broadcast(self, message: dict):
        for connection in self.active_connections:
            try:
                await connection.send_json(message)
            except Exception as e:
                print(f"Error broadcasting to connection: {e}")


manager = ConnectionManager()


@app.get("/")
async def root():
    """Health check endpoint."""
    return {
        "service": "Agent Recommender",
        "status": "running",
        "version": "1.0.0"
    }


@app.post("/api/analyze", response_model=AgentRecommendation)
async def analyze_conversation(conversation: ConversationInput):
    """
    Analyze conversation text and return agent recommendations.
    
    This is the main endpoint for processing meeting transcriptions.
    """
    try:
        recommendation = await agent_service.process_conversation(conversation)
        return recommendation
    except Exception as e:
        print(f"Error analyzing conversation: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/test")
async def test_with_example():
    """
    Test endpoint with example conversation.
    
    Useful for quick testing without sending custom input.
    """
    example_text = """We need to check the weather in Tokyo for next week's conference. 
    Also, we should translate our presentation slides to Japanese. 
    Can someone help with that?"""
    
    conversation = ConversationInput(
        text=example_text,
        context="Planning international conference",
        max_agents=5
    )
    
    try:
        recommendation = await agent_service.process_conversation(conversation)
        return {
            "input": example_text,
            "output": recommendation.model_dump()
        }
    except Exception as e:
        print(f"Error in test endpoint: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/accept-agent")
async def accept_agent(agent_data: dict):
    """
    Cache an agent that the user has accepted/selected.
    
    Request body should include:
    - agent: The agent object with name, description, address, etc.
    - query: The query/category this agent is relevant for
    """
    try:
        agent = agent_data.get("agent")
        query = agent_data.get("query")
        
        if not agent or not query:
            raise HTTPException(status_code=400, detail="Missing 'agent' or 'query' in request")
        
        await asi_one_client.add_accepted_agent(agent, query)
        
        return {
            "status": "success",
            "message": f"Agent '{agent.get('name')}' cached for '{query}'"
        }
    except Exception as e:
        print(f"Error accepting agent: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/interested-agent")
async def mark_interested_agent(agent_data: dict):
    """
    Mark that the user is interested in an agent.
    Tracks how many times agents appear and user interest separately.
    
    Request body should include:
    - agent: The agent object with name, description, address, etc.
    """
    try:
        agent = agent_data.get("agent")
        
        if not agent:
            raise HTTPException(status_code=400, detail="Missing 'agent' in request")
        
        await asi_one_client.mark_agent_interest(agent)
        
        # Get updated interest data from Oracle
        address = agent.get('address')
        from oracle_client import oracle_client
        interest_data = await oracle_client.get_agent_interest_data(address) or {}
        
        return {
            "status": "success",
            "message": f"Marked interest in '{agent.get('name')}'",
            "interest_count": interest_data.get('interest_count', 0),
            "appearance_count": interest_data.get('appearance_count', 0)
        }
    except Exception as e:
        print(f"Error marking agent interest: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/interested-agents")
async def get_interested_agents(min_interest: int = 1):
    """
    Get all agents the user has marked interest in.
    
    Query params:
    - min_interest: Minimum interest count to include (default: 1)
    
    Returns agents sorted by interest count (descending).
    """
    try:
        interested = await asi_one_client.get_interested_agents(min_interest)
        
        return {
            "status": "success",
            "count": len(interested),
            "agents": interested
        }
    except Exception as e:
        print(f"Error getting interested agents: {e}")
        raise HTTPException(status_code=500, detail=str(e))


@app.websocket("/ws/transcription")
async def websocket_transcription(websocket: WebSocket):
    """
    WebSocket endpoint for real-time transcription processing.
    
    Clients send transcription chunks and receive agent recommendations in real-time.
    """
    await manager.connect(websocket)
    conversation_buffer = []
    
    try:
        while True:
            # Receive transcription chunk
            data = await websocket.receive_text()
            chunk_data = json.loads(data)
            chunk = TranscriptionChunk(**chunk_data)
            
            # Add to buffer
            conversation_buffer.append(chunk.text)
            
            # Process when we have final transcription
            if chunk.is_final and len(conversation_buffer) >= 2:
                # Analyze last few chunks
                recent_text = " ".join(conversation_buffer[-5:])
                
                conversation = ConversationInput(
                    text=recent_text,
                    max_agents=3
                )
                
                try:
                    recommendation = await agent_service.process_conversation(conversation)
                    
                    # Send recommendation back
                    await websocket.send_json({
                        "type": "recommendation",
                        "data": recommendation.model_dump()
                    })
                    
                except Exception as e:
                    await websocket.send_json({
                        "type": "error",
                        "message": str(e)
                    })
            
            # Keep buffer manageable
            if len(conversation_buffer) > 20:
                conversation_buffer = conversation_buffer[-10:]
    
    except WebSocketDisconnect:
        manager.disconnect(websocket)
        print("WebSocket client disconnected")
    except Exception as e:
        print(f"WebSocket error: {e}")
        manager.disconnect(websocket)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=config.HOST,
        port=config.PORT,
        reload=True
    )
