"""Core service for agent recommendation logic."""
import json
import traceback
from typing import List, Dict, Any, Optional
from models import Agent, AgentRecommendation, ConversationInput
from asi_one_client import asi_one_client
from config import config


class AgentRecommenderService:
    """Service for analyzing conversations and recommending agents using ASI:One agentic models."""
    
    async def process_conversation(
        self, 
        conversation_input: ConversationInput
    ) -> AgentRecommendation:
        """
        Process conversation text and return agent recommendations.
        Uses ASI:One agentic model to discover real Agentverse agents.
        OPTIMIZED: Fast keyword matching first, falls back to AI analysis if needed.
        
        Args:
            conversation_input: The conversation to analyze
            
        Returns:
            AgentRecommendation with detected needs and suggested agents
        """
        print(f"\n[AgentService] === Processing Conversation (HYBRID MODE) ===")
        print(f"[AgentService] Text: {conversation_input.text[:100]}...")
        
        # Step 1: Fast local pattern matching (no API call)
        needs_agents = self._detect_agent_needs_fast(conversation_input.text)
        
        # Step 2: Extract search queries locally (no API call)
        search_queries = self._extract_search_queries_fast(conversation_input.text)
        
        # Step 2.5: If no keywords matched, use AI to intelligently detect needs (if enabled)
        # Only use AI if we have enough text (paragraph-level, not sentence-level)
        text_length = len(conversation_input.text.strip())
        has_enough_text = text_length >= config.MIN_TEXT_LENGTH_FOR_AI
        
        if config.USE_AI_FALLBACK and (not needs_agents or (search_queries and search_queries[0]['query'] == 'general assistance')):
            if not has_enough_text:
                print(f"[AgentService] Text too short ({text_length} chars < {config.MIN_TEXT_LENGTH_FOR_AI}) - skipping AI analysis")
                return AgentRecommendation(
                    topic_detected="Conversation in progress",
                    agents_needed=False,
                    recommended_agents=[],
                    confidence=0.5
                )
            
            print(f"[AgentService] No keyword match but enough text ({text_length} chars) - using AI to analyze...")
            
            # Option 1: Use agentic model for more intelligent discovery
            if config.USE_AGENTIC_FOR_DISCOVERY:
                ai_result = await self._agentic_detect_and_discover(conversation_input.text, conversation_input.max_agents)
            else:
                # Option 2: Use standard analysis model
                ai_result = await self._ai_detect_agent_needs(conversation_input.text)
            
            if ai_result['needs_agents']:
                needs_agents = True
                search_queries = ai_result['search_queries']
                print(f"[AgentService] AI detected agent needs: {[q['query'] for q in search_queries]}")
                
                # If agentic model already found agents, return them directly
                if 'agents' in ai_result and ai_result['agents']:
                    print(f"[AgentService] Agentic model already discovered {len(ai_result['agents'])} agents")
                    formatted_response = self._manual_format(ai_result['agents'], search_queries)
                    return AgentRecommendation(**formatted_response)
            else:
                print(f"[AgentService] AI determined no agents needed")
                return AgentRecommendation(
                    topic_detected=ai_result.get('topic', 'General conversation'),
                    agents_needed=False,
                    recommended_agents=[],
                    confidence=ai_result.get('confidence', 0.8)
                )
        
        if not needs_agents:
            print(f"[AgentService] No agent needs detected")
            return AgentRecommendation(
                topic_detected="General conversation",
                agents_needed=False,
                recommended_agents=[],
                confidence=0.9
            )
        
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
    
    async def _ai_detect_agent_needs(self, conversation_text: str) -> Dict[str, Any]:
        """
        Use ASI:One AI to intelligently detect if agents are needed and what to search for.
        This is a fallback when keyword matching doesn't find anything.
        
        Args:
            conversation_text: The conversation to analyze
            
        Returns:
            Dictionary with 'needs_agents', 'search_queries', 'topic', and 'confidence'
        """
        try:
            user_message = f"""Analyze this conversation and determine if AI agents would be helpful.

Conversation: {conversation_text}

Respond in JSON format:
{{
  "needs_agents": true/false,
  "topic": "brief description of what's being discussed",
  "confidence": 0.0-1.0,
  "search_queries": [
    {{"query": "specific capability needed", "reason": "why this agent is needed"}}
  ]
}}

Only set needs_agents=true if the conversation mentions tasks that would benefit from specialized AI agents (e.g., data analysis, API calls, external services, automation, specialized knowledge)."""

            messages = [{"role": "user", "content": user_message}]
            
            url = f"{asi_one_client.base_url}/chat/completions"
            payload = {
                "model": asi_one_client.analysis_model,
                "messages": messages,
                "temperature": 0.3,
                "max_tokens": 500
            }
            
            print(f"[AgentService] Calling AI for intelligent agent detection...")
            
            response = await asi_one_client.client.post(
                url,
                headers=asi_one_client._get_headers(),
                json=payload
            )
            
            if response.status_code != 200:
                print(f"[AgentService] AI detection failed: {response.status_code}")
                return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
            
            result = response.json()
            content = result["choices"][0]["message"]["content"]
            
            # Parse JSON response
            import re
            json_match = re.search(r'\{.*\}', content, re.DOTALL)
            if json_match:
                parsed = json.loads(json_match.group(0))
                print(f"[AgentService] AI analysis: needs_agents={parsed.get('needs_agents')}, queries={len(parsed.get('search_queries', []))}")
                return parsed
            else:
                print(f"[AgentService] Could not parse AI response")
                return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
                
        except Exception as e:
            print(f"[AgentService] Error in AI detection: {type(e).__name__}: {e}")
            return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
    
    async def _agentic_detect_and_discover(self, conversation_text: str, max_agents: int = 3) -> Dict[str, Any]:
        """
        Use ASI:One agentic model to both detect needs AND discover agents in one call.
        This is more intelligent but slower than keyword matching.
        
        Args:
            conversation_text: The conversation to analyze
            max_agents: Maximum number of agents to discover
            
        Returns:
            Dictionary with 'needs_agents', 'search_queries', 'topic', 'confidence', and optionally 'agents'
        """
        try:
            user_message = f"""Analyze this conversation and determine if AI agents from Agentverse would be helpful.
If yes, find {max_agents} relevant agents.

Conversation: {conversation_text}

Respond in JSON format:
{{
  "needs_agents": true/false,
  "topic": "brief description",
  "confidence": 0.0-1.0,
  "search_queries": [
    {{"query": "capability", "reason": "why needed"}}
  ],
  "agents": [
    {{"name": "", "description": "", "address": "agent1q...", "capabilities": [], "relevance": ""}}
  ]
}}

Only include agents if you can find real Agentverse agents that match the needs."""

            messages = [{"role": "user", "content": user_message}]
            
            url = f"{asi_one_client.base_url}/chat/completions"
            payload = {
                "model": asi_one_client.agentic_model,  # Use agentic model
                "messages": messages,
                "temperature": 0.2,
                "max_tokens": 1500
            }
            
            print(f"[AgentService] Calling agentic model for intelligent detection + discovery...")
            
            response = await asi_one_client.agentic_client.post(
                url,
                headers=asi_one_client._get_headers(),
                json=payload
            )
            
            if response.status_code != 200:
                print(f"[AgentService] Agentic detection failed: {response.status_code}")
                return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
            
            result = response.json()
            content = result["choices"][0]["message"]["content"]
            
            # Parse JSON response
            import re
            json_match = re.search(r'\{.*\}', content, re.DOTALL)
            if json_match:
                parsed = json.loads(json_match.group(0))
                print(f"[AgentService] Agentic analysis: needs_agents={parsed.get('needs_agents')}, agents={len(parsed.get('agents', []))}")
                
                # Track discovered agents
                if 'agents' in parsed and parsed['agents']:
                    for agent in parsed['agents']:
                        asi_one_client.track_agent_appearance(agent)
                    
                    # Cache the agents
                    if 'search_queries' in parsed:
                        for query in parsed['search_queries']:
                            asi_one_client._add_to_cache(query['query'], parsed['agents'])
                
                return parsed
            else:
                print(f"[AgentService] Could not parse agentic response")
                return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
                
        except Exception as e:
            print(f"[AgentService] Error in agentic detection: {type(e).__name__}: {e}")
            traceback.print_exc()
            return {'needs_agents': False, 'search_queries': [], 'topic': 'Unknown', 'confidence': 0.5}
    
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