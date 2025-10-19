"""Client for interacting with ASI:One API."""
import httpx
import json
from typing import List, Dict, Any, Optional
from config import config


class ASIOneClient:
    """Client for ASI:One API with tool calling support."""
    
    def __init__(self):
        self.base_url = config.ASI_ONE_BASE_URL
        self.api_key = config.ASI_ONE_API_KEY
        self.model = config.ASI_ONE_MODEL
        self.client = httpx.AsyncClient(timeout=60.0)
    
    def _get_headers(self) -> Dict[str, str]:
        """Get HTTP headers for API requests."""
        import uuid
        return {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json",
            "x-session-id": str(uuid.uuid4())  # Required by ASI:One API
        }
    
    
    async def analyze_conversation(
        self, 
        conversation_text: str,
        context: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Analyze conversation and get agent recommendations using tool calling.
        
        Args:
            conversation_text: The meeting conversation text
            context: Additional context about the meeting
            
        Returns:
            Dictionary with analysis results and tool calls
        """
        system_prompt = """You are an AI assistant monitoring a video meeting conversation. Your job is to:
1. Analyze the conversation to detect when specialized AI agents could help
2. Use the search_agents tool to find relevant agents when needed
3. Be proactive but not overzealous - only suggest agents when they would genuinely add value

Consider suggesting agents for:
- Technical tasks (weather, translation, calculations, data analysis)
- Specialized knowledge domains
- Automation opportunities
- Information retrieval needs

Do NOT suggest agents for:
- Simple conversation or small talk
- Tasks the participants can easily do themselves
- Vague or unclear needs"""

        user_message = f"Analyze this meeting conversation and determine if any specialized AI agents would be helpful:\n\n{conversation_text}"
        
        if context:
            user_message += f"\n\nAdditional context: {context}"
        
        messages = [
            {"role": "user", "content": user_message}
        ]
        
        try:
            url = f"{self.base_url}/chat/completions"
            payload = {
                "model": self.model,
                "messages": messages,
                "temperature": 0.3
            }
            
            response = await self.client.post(
                url,
                headers=self._get_headers(),
                json=payload
            )
            response.raise_for_status()
            
            return response.json()
            
        except httpx.HTTPError as e:
            print(f"Error calling ASI:One API: {e}")
            if hasattr(e, 'response') and e.response is not None:
                print(f"Response body: {e.response.text}")
            raise
    
    async def get_structured_output(
        self,
        conversation_text: str,
        agent_search_results: List[Dict[str, Any]],
        response_schema: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Get structured output from ASI:One based on conversation and agent results.
        
        Args:
            conversation_text: The original conversation
            agent_search_results: Results from agent searches
            response_schema: JSON schema for structured output
            
        Returns:
            Structured response matching the schema
        """
        user_message = f"""Based on this conversation and agent search results, create a JSON response.

Conversation: {conversation_text}

Agent search results: {json.dumps(agent_search_results, indent=2)}

Return a JSON object with:
- topic_detected: string describing the main need
- agents_needed: boolean
- confidence: number between 0 and 1
- recommended_agents: array of agent objects with name, description, relevance, address, rating

Format as valid JSON only."""

        messages = [
            {"role": "user", "content": user_message}
        ]
        
        try:
            url = f"{self.base_url}/chat/completions"
            payload = {
                "model": self.model,
                "messages": messages,
                "temperature": 0.2
            }
            
            response = await self.client.post(
                url,
                headers=self._get_headers(),
                json=payload
            )
            response.raise_for_status()
            
            result = response.json()
            content = result["choices"][0]["message"]["content"]
            
            # Try to extract JSON from the response
            try:
                return json.loads(content)
            except json.JSONDecodeError:
                # If response contains markdown code blocks, extract JSON
                import re
                json_match = re.search(r'```(?:json)?\s*(\{.*?\})\s*```', content, re.DOTALL)
                if json_match:
                    return json.loads(json_match.group(1))
                # Try to find any JSON object in the response
                json_match = re.search(r'\{.*\}', content, re.DOTALL)
                if json_match:
                    return json.loads(json_match.group(0))
                raise
            
        except httpx.HTTPError as e:
            print(f"Error getting structured output: {e}")
            if hasattr(e, 'response') and e.response is not None:
                print(f"Response body: {e.response.text}")
            raise
        except json.JSONDecodeError as e:
            print(f"Error parsing JSON response: {e}")
            print(f"Response content: {content}")
            raise
    
    async def close(self):
        """Close the HTTP client."""
        await self.client.aclose()


# Singleton instance
asi_one_client = ASIOneClient()
