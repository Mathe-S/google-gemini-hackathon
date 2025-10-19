"""Core service for agent recommendation logic."""
import json
from typing import List, Dict, Any
from models import Agent, AgentRecommendation, ConversationInput
from asi_one_client import asi_one_client
from agentverse_client import agentverse_client


class AgentRecommenderService:
    """Service for analyzing conversations and recommending agents."""
    
    async def process_conversation(
        self, 
        conversation_input: ConversationInput
    ) -> AgentRecommendation:
        """
        Process conversation text and return agent recommendations.
        
        Args:
            conversation_input: The conversation to analyze
            
        Returns:
            AgentRecommendation with detected needs and suggested agents
        """
        # Step 1: Analyze conversation with ASI:One
        asi_response = await asi_one_client.analyze_conversation(
            conversation_input.text,
            conversation_input.context
        )
        
        # Step 2: Extract the assistant's analysis
        try:
            analysis_text = asi_response["choices"][0]["message"]["content"]
        except (KeyError, IndexError):
            print(f"Unexpected ASI:One response format: {asi_response}")
            return AgentRecommendation(
                topic_detected="Error analyzing conversation",
                agents_needed=False,
                recommended_agents=[],
                confidence=0.0
            )
        
        # Step 3: Determine if agents are needed based on keywords
        needs_agents = self._detect_agent_needs(analysis_text, conversation_input.text)
        
        if not needs_agents:
            return AgentRecommendation(
                topic_detected="General conversation",
                agents_needed=False,
                recommended_agents=[],
                confidence=0.9
            )
        
        # Step 4: Extract search queries from the analysis
        search_queries = self._extract_search_queries(analysis_text, conversation_input.text)
        
        # Step 5: Search for agents (or generate recommendations if AgentVerse is down)
        all_agents = []
        for query_info in search_queries:
            query = query_info["query"]
            reason = query_info["reason"]
            
            # Try to search AgentVerse
            agent_results = await agentverse_client.search_agents(
                query=query,
                limit=conversation_input.max_agents
            )
            
            # If AgentVerse fails, generate mock agents based on the query
            if not agent_results:
                print(f"[AgentService] AgentVerse returned no results, generating recommendations for: {query}")
                agent_results = self._generate_mock_agents(query, conversation_input.max_agents)
            
            # Add relevance reason to each agent
            for agent_data in agent_results:
                agent_data["relevance"] = reason
                all_agents.append(agent_data)
        
        # Step 6: Format response
        if all_agents:
            structured_response = await self._format_structured_response(
                conversation_input.text,
                all_agents,
                search_queries
            )
            return AgentRecommendation(**structured_response)
        else:
            # No agents found
            return AgentRecommendation(
                topic_detected="Technical needs detected but no agents found",
                agents_needed=True,
                recommended_agents=[],
                confidence=0.5
            )
    
    def _detect_agent_needs(self, analysis_text: str, conversation_text: str) -> bool:
        """Detect if specialized agents are needed based on conversation content."""
        # Keywords that suggest technical needs
        technical_keywords = [
            "weather", "forecast", "temperature", "climate",
            "translate", "translation", "language",
            "analyze", "analysis", "data", "statistics",
            "visualization", "visualize", "chart", "graph", "plot",
            "database", "sql", "query",
            "api", "endpoint", "integration",
            "calculate", "computation", "compute", "math",
            "search", "find", "lookup", "retrieve",
            "help with", "need to", "can someone", "how do i",
            "configure", "setup", "install", "deploy",
            "book", "booking", "reservation", "schedule",
            "flight", "hotel", "travel", "trip",
            "convert", "conversion", "exchange",
            "summarize", "summary", "report"
        ]
        
        # Action verbs that indicate requests
        action_verbs = [
            "need", "want", "would like", "can you", "could you",
            "help me", "show me", "tell me", "find me",
            "get me", "fetch", "retrieve", "look up"
        ]
        
        # Combine analysis and conversation for checking
        combined_text = (analysis_text + " " + conversation_text).lower()
        
        # Check for technical keywords
        keyword_found = False
        for keyword in technical_keywords:
            if keyword in combined_text:
                keyword_found = True
                print(f"[AgentService] Found technical keyword: '{keyword}'")
                break
        
        # Check for action verbs (indicates a request)
        action_found = False
        for verb in action_verbs:
            if verb in combined_text:
                action_found = True
                print(f"[AgentService] Found action verb: '{verb}'")
                break
        
        # Need both a technical keyword AND an action verb for high confidence
        # Or just a strong technical keyword
        strong_keywords = ["weather", "translate", "analyze", "book", "flight", "hotel"]
        strong_keyword_found = any(kw in combined_text for kw in strong_keywords)
        
        result = (keyword_found and action_found) or strong_keyword_found
        print(f"[AgentService] Agent needs detected: {result} (keyword={keyword_found}, action={action_found}, strong={strong_keyword_found})")
        
        return result
    
    def _extract_search_queries(self, analysis_text: str, conversation_text: str) -> List[Dict[str, str]]:
        """Extract search queries from the conversation."""
        queries = []
        text_lower = conversation_text.lower()
        
        # Simple keyword-based extraction
        if "weather" in text_lower or "forecast" in text_lower:
            queries.append({
                "query": "weather forecast",
                "reason": "User needs weather information"
            })
        
        if "translate" in text_lower or "translation" in text_lower:
            queries.append({
                "query": "language translation",
                "reason": "User needs translation services"
            })
        
        if "data" in text_lower and ("analyze" in text_lower or "analysis" in text_lower):
            queries.append({
                "query": "data analysis",
                "reason": "User needs data analysis help"
            })
        
        if "visualiz" in text_lower or "chart" in text_lower or "graph" in text_lower:
            queries.append({
                "query": "data visualization",
                "reason": "User needs visualization tools"
            })
        
        if "database" in text_lower:
            queries.append({
                "query": "database management",
                "reason": "User needs database assistance"
            })
        
        if "api" in text_lower:
            queries.append({
                "query": "API integration",
                "reason": "User needs API help"
            })
        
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
        
        if "travel" in text_lower or "trip" in text_lower:
            queries.append({
                "query": "travel planning",
                "reason": "User needs travel assistance"
            })
        
        # If no specific queries found but agents are needed, use generic search
        if not queries:
            queries.append({
                "query": "general assistance",
                "reason": "User needs specialized help"
            })
        
        print(f"[AgentService] Extracted {len(queries)} search queries: {[q['query'] for q in queries]}")
        return queries
    
    def _generate_mock_agents(self, query: str, limit: int) -> List[Dict[str, Any]]:
        """Generate mock agent recommendations when AgentVerse is unavailable."""
        # Define mock agents based on common queries
        agent_templates = {
            "weather": [
                {
                    "name": "Weather Forecast Agent",
                    "description": "Provides real-time weather forecasts and climate data for any location worldwide",
                    "address": "agent1qweatherforecast123",
                    "rating": 4.8
                },
                {
                    "name": "Climate Data Agent",
                    "description": "Historical and predictive climate analysis with detailed meteorological insights",
                    "address": "agent1qclimatedata456",
                    "rating": 4.6
                }
            ],
            "translation": [
                {
                    "name": "Multi-Language Translator",
                    "description": "Translates text between 100+ languages with high accuracy and context awareness",
                    "address": "agent1qtranslator789",
                    "rating": 4.9
                },
                {
                    "name": "Language Expert Agent",
                    "description": "Professional translation with cultural context and idiomatic expressions",
                    "address": "agent1qlanguage012",
                    "rating": 4.7
                }
            ],
            "data analysis": [
                {
                    "name": "Data Analytics Agent",
                    "description": "Advanced statistical analysis and insights from complex datasets",
                    "address": "agent1qdataanalytics345",
                    "rating": 4.8
                },
                {
                    "name": "Business Intelligence Agent",
                    "description": "Transform raw data into actionable business insights and visualizations",
                    "address": "agent1qbusinessintel678",
                    "rating": 4.6
                }
            ],
            "flight booking": [
                {
                    "name": "Flight Booking Agent",
                    "description": "Search and book flights across all major airlines with best price guarantees",
                    "address": "agent1qflightbooking901",
                    "rating": 4.7
                },
                {
                    "name": "Travel Planning Agent",
                    "description": "Complete travel itinerary planning including flights, hotels, and activities",
                    "address": "agent1qtravelplan234",
                    "rating": 4.8
                }
            ],
            "hotel booking": [
                {
                    "name": "Hotel Reservation Agent",
                    "description": "Find and book hotels worldwide with exclusive deals and member rates",
                    "address": "agent1qhotelbook567",
                    "rating": 4.6
                },
                {
                    "name": "Accommodation Expert",
                    "description": "Personalized hotel recommendations based on preferences and budget",
                    "address": "agent1qaccommodation890",
                    "rating": 4.7
                }
            ],
            "default": [
                {
                    "name": "General Assistant Agent",
                    "description": f"Specialized agent for {query} tasks with comprehensive capabilities",
                    "address": "agent1qgeneral123",
                    "rating": 4.5
                },
                {
                    "name": "Task Automation Agent",
                    "description": f"Automates {query} workflows with intelligent decision-making",
                    "address": "agent1qautomation456",
                    "rating": 4.4
                }
            ]
        }
        
        # Find matching template
        query_lower = query.lower()
        agents = None
        
        for key in agent_templates:
            if key in query_lower:
                agents = agent_templates[key]
                break
        
        if not agents:
            agents = agent_templates["default"]
        
        return agents[:limit]
    
    async def _format_structured_response(
        self,
        conversation_text: str,
        agent_results: List[Dict[str, Any]],
        search_queries: List[Dict[str, str]]
    ) -> Dict[str, Any]:
        """Format agent results into structured response."""
        # Define the response schema
        schema = {
            "type": "object",
            "properties": {
                "topic_detected": {
                    "type": "string",
                    "description": "The main topic or need detected"
                },
                "agents_needed": {
                    "type": "boolean",
                    "description": "Whether agents are needed"
                },
                "confidence": {
                    "type": "number",
                    "description": "Confidence score between 0 and 1"
                },
                "recommended_agents": {
                    "type": "array",
                    "items": {
                        "type": "object",
                        "properties": {
                            "name": {"type": "string"},
                            "description": {"type": "string"},
                            "address": {"type": ["string", "null"]},
                            "rating": {"type": ["number", "null"]},
                            "relevance": {"type": "string"}
                        },
                        "required": ["name", "description", "relevance"],
                        "additionalProperties": False
                    }
                }
            },
            "required": ["topic_detected", "agents_needed", "confidence", "recommended_agents"],
            "additionalProperties": False
        }
        
        try:
            structured = await asi_one_client.get_structured_output(
                conversation_text=conversation_text,
                agent_search_results=agent_results,
                response_schema=schema
            )
            return structured
        except Exception as e:
            print(f"Error formatting structured response: {e}")
            # Fallback to manual formatting
            return self._manual_format(agent_results, search_queries)
    
    def _manual_format(
        self,
        agent_results: List[Dict[str, Any]],
        search_queries: List[Dict[str, str]]
    ) -> Dict[str, Any]:
        """Manually format response if structured output fails."""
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
        
        return {
            "topic_detected": topic_detected,
            "agents_needed": True,
            "confidence": 0.8,
            "recommended_agents": agents
        }


# Singleton instance
agent_service = AgentRecommenderService()
