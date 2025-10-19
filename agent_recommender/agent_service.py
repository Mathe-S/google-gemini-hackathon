"""Core service for agent recommendation logic."""
import json
import traceback
from typing import List, Dict, Any, Optional
from models import Agent, AgentRecommendation, ConversationInput
from asi_one_client import asi_one_client


class AgentRecommenderService:
    """Service for analyzing conversations and recommending agents using ASI:One agentic models."""
    
    async def process_conversation(
        self, 
        conversation_input: ConversationInput
    ) -> AgentRecommendation:
        """
        Process conversation text and return agent recommendations.
        Uses ASI:One agentic model to discover real Agentverse agents.
        OPTIMIZED: Skips initial analysis call for fastest response.
        
        Args:
            conversation_input: The conversation to analyze
            
        Returns:
            AgentRecommendation with detected needs and suggested agents
        """
        print(f"\n[AgentService] === Processing Conversation (FAST MODE) ===")
        print(f"[AgentService] Text: {conversation_input.text[:100]}...")
        
        # Step 1: Fast local pattern matching (no API call)
        needs_agents = self._detect_agent_needs_fast(conversation_input.text)
        
        if not needs_agents:
            print(f"[AgentService] No agent needs detected")
            return AgentRecommendation(
                topic_detected="General conversation",
                agents_needed=False,
                recommended_agents=[],
                confidence=0.9
            )
        
        # Step 2: Extract search queries locally (no API call)
        search_queries = self._extract_search_queries_fast(conversation_input.text)
        
        # Step 3: CHECK CACHE FIRST for instant results
        print(f"[AgentService] Checking cache first for instant results...")
        cached_agents = asi_one_client._get_from_cache(search_queries, conversation_input.max_agents)
        
        if cached_agents:
            # Enrich cached agents with interest data
            for agent in cached_agents:
                address = agent.get('address')
                if address and address in asi_one_client.agent_interest:
                    agent['appearance_count'] = asi_one_client.agent_interest[address]['appearance_count']
                    agent['interest_count'] = asi_one_client.agent_interest[address]['interest_count']
                    
            print(f"[AgentService] ✅ Found {len(cached_agents)} agents in cache - returning immediately")
            
            # Add relevance to cached agents
            for agent in cached_agents:
                if "relevance" not in agent:
                    if search_queries:
                        agent["relevance"] = search_queries[0]["reason"]
                    else:
                        agent["relevance"] = "Relevant to conversation needs"
            
            formatted_response = self._manual_format(cached_agents, search_queries)
            return AgentRecommendation(**formatted_response)
        
        # Step 4: No cache - use ASI:One agentic model to discover agents from Agentverse
        print(f"[AgentService] No cache available - searching Agentverse...")
        
        try:
            agents = await asi_one_client.discover_agents_from_agentverse(
                conversation_text=conversation_input.text,
                search_queries=search_queries,
                conversation_id=conversation_input.context or None,
                max_agents=conversation_input.max_agents
            )
        except Exception as e:
            print(f"[AgentService] Error discovering agents: {type(e).__name__}: {e}")
            agents = []
        
        # Step 5: Add relevance to agents if not already present
        for agent in agents:
            if "relevance" not in agent:
                # Match agent to first query
                if search_queries:
                    agent["relevance"] = search_queries[0]["reason"]
                else:
                    agent["relevance"] = "Relevant to conversation needs"
        
        # Step 6: Format and return response
        if agents:
            print(f"[AgentService] Returning {len(agents)} agents from Agentverse")
            formatted_response = self._manual_format(agents, search_queries)
            return AgentRecommendation(**formatted_response)
        else:
            print(f"[AgentService] No agents discovered from Agentverse")
            return AgentRecommendation(
                topic_detected=", ".join([q["query"] for q in search_queries]) if search_queries else "specialized assistance",
                agents_needed=True,
                recommended_agents=[],
                confidence=0.7
            )
    
    def _detect_agent_needs_fast(self, conversation_text: str) -> bool:
        """
        Fast detection of agent needs using local pattern matching only.
        OPTIMIZED: No API calls, instant response.
        
        Args:
            conversation_text: Original conversation text
            
        Returns:
            True if agents are needed, False otherwise
        """
        text_lower = conversation_text.lower()
        
        # Strong keywords that definitely need agents
        strong_keywords = [
            "weather", "forecast", "temperature", "climate",
            "translate", "translation", "language",
            "analyze", "analysis", "data", "statistics",
            "visualization", "visualize", "chart", "graph",
            "database", "sql",
            "api", "endpoint",
            "book", "booking", "reservation",
            "flight", "hotel", "travel",
            "financial", "stock", "market"
        ]
        
        for keyword in strong_keywords:
            if keyword in text_lower:
                print(f"[AgentService] FAST: Found keyword '{keyword}' - agents needed")
                return True
        
        print(f"[AgentService] FAST: No agent keywords found")
        return False
    
    def _extract_search_queries_fast(self, conversation_text: str) -> List[Dict[str, str]]:
        """
        Fast extraction of search queries using local pattern matching.
        OPTIMIZED: No API calls, instant response.
        
        Args:
            conversation_text: Original conversation
            
        Returns:
            List of query dictionaries with 'query' and 'reason' keys
        """
        queries = []
        text_lower = conversation_text.lower()
        
        # Weather
        if "weather" in text_lower or "forecast" in text_lower:
            queries.append({
                "query": "weather forecast",
                "reason": "User needs weather information"
            })
        
        # Translation
        if "translate" in text_lower or "translation" in text_lower:
            queries.append({
                "query": "language translation",
                "reason": "User needs translation services"
            })
        
        # Data Analysis
        if "data" in text_lower and ("analyze" in text_lower or "analysis" in text_lower):
            queries.append({
                "query": "data analysis",
                "reason": "User needs data analysis help"
            })
        
        # Data Visualization
        if "visualiz" in text_lower or "chart" in text_lower or "graph" in text_lower:
            queries.append({
                "query": "data visualization",
                "reason": "User needs visualization tools"
            })
        
        # Database
        if "database" in text_lower or "sql" in text_lower:
            queries.append({
                "query": "database management",
                "reason": "User needs database assistance"
            })
        
        # API Integration
        if "api" in text_lower:
            queries.append({
                "query": "API integration",
                "reason": "User needs API help"
            })
        
        # Booking
        if "book" in text_lower or "booking" in text_lower or "reservation" in text_lower:
            if "flight" in text_lower:
                queries.append({
                    "query": "flight booking",
                    "reason": "User wants to book a flight"
                })
            elif "hotel" in text_lower:
                queries.append({
                    "query": "hotel booking",
                    "reason": "User wants to book a hotel"
                })
            else:
                queries.append({
                    "query": "booking and reservation",
                    "reason": "User needs booking assistance"
                })
        
        # Travel
        if "travel" in text_lower or "trip" in text_lower:
            queries.append({
                "query": "travel planning",
                "reason": "User needs travel assistance"
            })
        
        # Financial
        if "financial" in text_lower or "finance" in text_lower or "stock" in text_lower:
            queries.append({
                "query": "financial analysis",
                "reason": "User needs financial information or analysis"
            })
        
        # If no specific queries found but agents are needed, use generic search
        if not queries:
            queries.append({
                "query": "general assistance",
                "reason": "User needs specialized help"
            })
        
        print(f"[AgentService] Extracted {len(queries)} search queries: {[q['query'] for q in queries]}")
        return queries
    
    def _manual_format(
        self,
        agent_results: List[Dict[str, Any]],
        search_queries: List[Dict[str, str]]
    ) -> Dict[str, Any]:
        """
        Manually format response into AgentRecommendation structure.
        
        Args:
            agent_results: List of agents discovered from Agentverse
            search_queries: List of search queries used
            
        Returns:
            Dictionary matching AgentRecommendation model
        """
        topics = [q["query"] for q in search_queries]
        topic_detected = ", ".join(topics) if topics else "specialized assistance"
        
        agents = []
        for agent_data in agent_results[:5]:  # Limit to top 5
            agents.append({
                "name": agent_data.get("name", "Unknown Agent"),
                "description": agent_data.get("description", "No description available"),
                "address": agent_data.get("address"),
                "rating": agent_data.get("rating"),
                "relevance": agent_data.get("relevance", "Relevant to conversation needs")
            })
        
        print(f"[AgentService] Formatted response: {len(agents)} agents for '{topic_detected}'")
        
        return {
            "topic_detected": topic_detected,
            "agents_needed": True,
            "confidence": 0.8 if agents else 0.5,
            "recommended_agents": agents
        }


# Singleton instance
agent_service = AgentRecommenderService()