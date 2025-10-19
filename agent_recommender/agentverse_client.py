"""Client for interacting with AgentVerse API."""
import httpx
from typing import List, Dict, Any, Optional
from config import config


class AgentVerseClient:
    """
    Client for AgentVerse marketplace.
    
    Note: This client is deprecated in favor of using ASI:One agentic models.
    The AgentVerse REST API is not publicly available (returns 405 Method Not Allowed).
    Instead, use ASI:One's agentic models (asi1-fast-agentic, asi1-agentic) which
    have direct access to the Agentverse marketplace and can discover agents automatically.
    
    This client is kept for potential future use if AgentVerse opens a public API.
    """
    
    def __init__(self):
        self.base_url = config.AGENTVERSE_BASE_URL
        self.client = httpx.AsyncClient(timeout=30.0)
        
        print("[AgentVerse] Client initialized")
        print("[AgentVerse] Note: Direct API not available - using ASI:One agentic models instead")
        print(f"[AgentVerse] Base URL: {self.base_url}")
    
    async def search_agents(
        self, 
        query: str, 
        limit: int = 5,
        min_rating: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Search for agents on AgentVerse.
        
        NOTE: This method currently returns empty list because AgentVerse
        does not expose a public REST API. Use ASI:One agentic models instead.
        
        Args:
            query: Search query describing the needed capability
            limit: Maximum number of agents to return
            min_rating: Minimum agent rating filter
            
        Returns:
            Empty list (API not available)
        """
        print(f"[AgentVerse] Search requested for: '{query}'")
        print(f"[AgentVerse] Direct API not available - recommend using ASI:One agentic models")
        
        try:
            # Attempt to call the API (will fail with 405)
            url = f"{self.base_url}/search/agents"
            params = {
                "query": query,
                "limit": limit
            }
            
            if min_rating is not None:
                params["min_rating"] = min_rating
            
            print(f"[AgentVerse] Attempting: GET {url}")
            
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Handle different response formats
            if isinstance(data, dict) and "agents" in data:
                agents = data["agents"]
                print(f"[AgentVerse] Found {len(agents)} agents")
                return agents
            elif isinstance(data, list):
                print(f"[AgentVerse] Found {len(data)} agents")
                return data
            else:
                print(f"[AgentVerse] Unexpected response format")
                return []
                
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 405:
                print(f"[AgentVerse] ⚠️  API endpoint not available (405 Method Not Allowed)")
                print(f"[AgentVerse] This is expected - AgentVerse doesn't have a public REST API")
                print(f"[AgentVerse] Use ASI:One agentic models for agent discovery instead")
            else:
                print(f"[AgentVerse] HTTP error {e.response.status_code}: {e}")
            return []
            
        except httpx.HTTPError as e:
            print(f"[AgentVerse] Connection error: {e}")
            return []
            
        except Exception as e:
            print(f"[AgentVerse] Unexpected error: {type(e).__name__}: {e}")
            return []
    
    async def get_agent_details(self, agent_address: str) -> Optional[Dict[str, Any]]:
        """
        Get detailed information about a specific agent.
        
        NOTE: This method currently returns None because AgentVerse
        does not expose a public REST API.
        
        Args:
            agent_address: The agent's unique address (format: agent1q...)
            
        Returns:
            None (API not available)
        """
        print(f"[AgentVerse] Agent details requested for: {agent_address}")
        print(f"[AgentVerse] Direct API not available")
        
        try:
            url = f"{self.base_url}/agents/{agent_address}"
            
            print(f"[AgentVerse] Attempting: GET {url}")
            
            response = await self.client.get(url)
            response.raise_for_status()
            
            agent = response.json()
            print(f"[AgentVerse] Retrieved agent: {agent.get('name', 'Unknown')}")
            return agent
            
        except httpx.HTTPStatusError as e:
            if e.response.status_code == 405:
                print(f"[AgentVerse] ⚠️  API endpoint not available (405 Method Not Allowed)")
            else:
                print(f"[AgentVerse] HTTP error {e.response.status_code}: {e}")
            return None
            
        except httpx.HTTPError as e:
            print(f"[AgentVerse] Connection error: {e}")
            return None
            
        except Exception as e:
            print(f"[AgentVerse] Unexpected error: {type(e).__name__}: {e}")
            return None
    
    async def list_agent_categories(self) -> List[str]:
        """
        List available agent categories.
        
        NOTE: Placeholder method - not implemented.
        
        Returns:
            Empty list (API not available)
        """
        print(f"[AgentVerse] Categories listing not available via API")
        return []
    
    async def get_agent_by_capability(self, capability: str) -> List[Dict[str, Any]]:
        """
        Find agents by specific capability.
        
        NOTE: Placeholder method - use ASI:One agentic models instead.
        
        Args:
            capability: The capability to search for
            
        Returns:
            Empty list (use ASI:One agentic models instead)
        """
        print(f"[AgentVerse] Capability search for '{capability}' - use ASI:One agentic models")
        return []
    
    async def close(self):
        """Close the HTTP client."""
        print("[AgentVerse] Closing client connection")
        await self.client.aclose()


# Singleton instance
agentverse_client = AgentVerseClient()