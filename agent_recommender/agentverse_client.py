"""Client for interacting with AgentVerse API."""
import httpx
from typing import List, Dict, Any, Optional
from config import config


class AgentVerseClient:
    """Client for searching and retrieving agents from AgentVerse."""
    
    def __init__(self):
        self.base_url = config.AGENTVERSE_BASE_URL
        self.client = httpx.AsyncClient(timeout=30.0)
    
    async def search_agents(
        self, 
        query: str, 
        limit: int = 5,
        min_rating: Optional[float] = None
    ) -> List[Dict[str, Any]]:
        """
        Search for agents on AgentVerse.
        
        Args:
            query: Search query describing the needed capability
            limit: Maximum number of agents to return
            min_rating: Minimum agent rating filter
            
        Returns:
            List of agent dictionaries with metadata
        """
        try:
            url = f"{self.base_url}/search/agents"
            params = {
                "query": query,
                "limit": limit
            }
            
            if min_rating is not None:
                params["min_rating"] = min_rating
            
            response = await self.client.get(url, params=params)
            response.raise_for_status()
            
            data = response.json()
            
            # Handle different response formats
            if isinstance(data, dict) and "agents" in data:
                return data["agents"]
            elif isinstance(data, list):
                return data
            else:
                return []
                
        except httpx.HTTPError as e:
            print(f"Error searching AgentVerse: {e}")
            return []
        except Exception as e:
            print(f"Unexpected error in AgentVerse search: {e}")
            return []
    
    async def get_agent_details(self, agent_address: str) -> Optional[Dict[str, Any]]:
        """
        Get detailed information about a specific agent.
        
        Args:
            agent_address: The agent's unique address
            
        Returns:
            Agent details dictionary or None if not found
        """
        try:
            url = f"{self.base_url}/agents/{agent_address}"
            response = await self.client.get(url)
            response.raise_for_status()
            return response.json()
        except httpx.HTTPError as e:
            print(f"Error getting agent details: {e}")
            return None
    
    async def close(self):
        """Close the HTTP client."""
        await self.client.aclose()


# Singleton instance
agentverse_client = AgentVerseClient()
