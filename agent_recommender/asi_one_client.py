"""Client for interacting with ASI:One API with Agentverse integration."""
import httpx
import json
import traceback
import sys
import uuid
import pickle
import os
from typing import List, Dict, Any, Optional
from datetime import datetime
from config import config


class ASIOneClient:
    """Client for ASI:One API - uses agentic models to discover Agentverse agents."""
    
    def __init__(self):
        self.base_url = config.ASI_ONE_BASE_URL
        self.api_key = config.ASI_ONE_API_KEY
        self.analysis_model = config.ASI_ONE_MODEL
        self.agentic_model = config.ASI_ONE_AGENTIC_MODEL
        
        # Client for regular analysis calls
        self.client = httpx.AsyncClient(
            timeout=config.ANALYSIS_TIMEOUT,
            limits=httpx.Limits(
                max_keepalive_connections=5,
                max_connections=10,
                keepalive_expiry=30.0
            )
        )
        
        # Separate client for agentic calls with longer timeout
        self.agentic_client = httpx.AsyncClient(
            timeout=config.AGENTIC_TIMEOUT,
            limits=httpx.Limits(
                max_keepalive_connections=5,
                max_connections=10,
                keepalive_expiry=30.0
            )
        )
        
        # Session management
        self.sessions: Dict[str, str] = {}
        
        # Agent cache for previously discovered agents
        self.cache_file = "agent_cache.pkl"
        self.agent_cache: Dict[str, List[Dict[str, Any]]] = self._load_cache()
        
        # Agent interest tracking (separate from cache)
        self.interest_file = "agent_interest.pkl"
        self.agent_interest: Dict[str, Dict[str, Any]] = self._load_interest()
        
        print(f"[ASI:One] Initialized")
        print(f"[ASI:One] Base URL: {self.base_url}")
        print(f"[ASI:One] Analysis Model: {self.analysis_model} (timeout: {config.ANALYSIS_TIMEOUT}s)")
        print(f"[ASI:One] Agentic Model: {self.agentic_model} (timeout: {config.AGENTIC_TIMEOUT}s)")
        print(f"[ASI:One] API Key present: {bool(self.api_key)}")
        print(f"[ASI:One] Cached agents loaded: {sum(len(v) for v in self.agent_cache.values())} agents across {len(self.agent_cache)} categories")
        print(f"[ASI:One] Interest tracking: {len(self.agent_interest)} agents tracked")
    
    def _get_headers(self, session_id: Optional[str] = None) -> Dict[str, str]:
        """Get HTTP headers for API requests."""
        headers = {
            "Authorization": f"Bearer {self.api_key}",
            "Content-Type": "application/json"
        }
        
        # Always include session ID (generate if not provided)
        if not session_id:
            session_id = str(uuid.uuid4())
        headers["x-session-id"] = session_id
        
        return headers
    
    def _get_or_create_session(self, conversation_id: str) -> str:
        """Always create a fresh session for faster responses."""
        session_id = str(uuid.uuid4())
        print(f"[ASI:One] Created fresh session: {session_id}")
        return session_id
    
    def _load_cache(self) -> Dict[str, List[Dict[str, Any]]]:
        """Load agent cache from disk."""
        if os.path.exists(self.cache_file):
            try:
                with open(self.cache_file, 'rb') as f:
                    cache = pickle.load(f)
                    print(f"[ASI:One] Loaded agent cache from {self.cache_file}")
                    return cache
            except Exception as e:
                print(f"[ASI:One] Error loading cache: {e}")
        return {}
    
    def _load_interest(self) -> Dict[str, Dict[str, Any]]:
        """Load agent interest tracking from disk."""
        if os.path.exists(self.interest_file):
            try:
                with open(self.interest_file, 'rb') as f:
                    interest = pickle.load(f)
                    print(f"[ASI:One] Loaded agent interest from {self.interest_file}")
                    return interest
            except Exception as e:
                print(f"[ASI:One] Error loading interest data: {e}")
        return {}
    
    def _save_interest(self):
        """Save agent interest tracking to disk."""
        try:
            with open(self.interest_file, 'wb') as f:
                pickle.dump(self.agent_interest, f)
            print(f"[ASI:One] Saved agent interest to {self.interest_file}")
        except Exception as e:
            print(f"[ASI:One] Error saving interest data: {e}")
    
    def _save_cache(self):
        """Save agent cache to disk."""
        try:
            with open(self.cache_file, 'wb') as f:
                pickle.dump(self.agent_cache, f)
            print(f"[ASI:One] Saved agent cache to {self.cache_file}")
        except Exception as e:
            print(f"[ASI:One] Error saving cache: {e}")
    
    def _add_to_cache(self, query: str, agents: List[Dict[str, Any]]):
        """Add discovered agents to cache."""
        cache_key = query.lower().strip()
        if cache_key not in self.agent_cache:
            self.agent_cache[cache_key] = []
        
        # Add new agents, avoiding duplicates by address
        existing_addresses = {a.get('address') for a in self.agent_cache[cache_key]}
        for agent in agents:
            if agent.get('address') and agent['address'] not in existing_addresses:
                agent['cached_at'] = datetime.now().isoformat()
                self.agent_cache[cache_key].append(agent)
                existing_addresses.add(agent['address'])
        
        self._save_cache()
        print(f"[ASI:One] Added {len(agents)} agents to cache for '{query}'")
    
    def _get_from_cache(self, queries: List[Dict[str, str]], max_agents: int) -> List[Dict[str, Any]]:
        """Retrieve agents from cache based on queries."""
        cached_agents = []
        
        for query in queries:
            cache_key = query['query'].lower().strip()
            if cache_key in self.agent_cache:
                agents = self.agent_cache[cache_key]
                print(f"[ASI:One] Found {len(agents)} cached agents for '{query['query']}'")
                for agent in agents:
                    if len(cached_agents) < max_agents:
                        agent_copy = agent.copy()
                        agent_copy['relevance'] = query['reason']
                        agent_copy['source'] = 'cache'
                        
                        # Enrich with interest data if available
                        address = agent_copy.get('address')
                        if address and address in self.agent_interest:
                            agent_copy['appearance_count'] = self.agent_interest[address]['appearance_count']
                            agent_copy['interest_count'] = self.agent_interest[address]['interest_count']
                        
                        cached_agents.append(agent_copy)
        
        return cached_agents[:max_agents]
    
    def add_accepted_agent(self, agent: Dict[str, Any], query: str):
        """
        Manually add an accepted/selected agent to the cache.
        Call this when a user explicitly accepts or uses an agent.
        
        Args:
            agent: The agent data to cache
            query: The query/category this agent is relevant for
        """
        self._add_to_cache(query, [agent])
        print(f"[ASI:One] User accepted agent '{agent.get('name')}' for '{query}'")
    
    def mark_agent_interest(self, agent: Dict[str, Any]):
        """
        Mark that a user is interested in an agent.
        Tracks appearance count and user interest separately.
        
        Args:
            agent: The agent data
        """
        address = agent.get('address')
        if not address:
            print(f"[ASI:One] Cannot track interest - agent has no address")
            return
        
        if address not in self.agent_interest:
            # First time seeing this agent
            self.agent_interest[address] = {
                'name': agent.get('name', 'Unknown'),
                'description': agent.get('description', ''),
                'address': address,
                'capabilities': agent.get('capabilities', []),
                'appearance_count': 0,
                'interest_count': 0,
                'first_seen': datetime.now().isoformat(),
                'last_seen': datetime.now().isoformat(),
            }
        
        # Increment interest count
        self.agent_interest[address]['interest_count'] += 1
        self.agent_interest[address]['last_seen'] = datetime.now().isoformat()
        
        self._save_interest()
        print(f"[ASI:One] User marked interest in '{agent.get('name')}' (total interest: {self.agent_interest[address]['interest_count']})")
    
    def track_agent_appearance(self, agent: Dict[str, Any]):
        """
        Track that an agent appeared in search results.
        Called automatically when agents are discovered.
        
        Args:
            agent: The agent data
        """
        address = agent.get('address')
        if not address:
            return
        
        if address not in self.agent_interest:
            self.agent_interest[address] = {
                'name': agent.get('name', 'Unknown'),
                'description': agent.get('description', ''),
                'address': address,
                'capabilities': agent.get('capabilities', []),
                'appearance_count': 0,
                'interest_count': 0,
                'first_seen': datetime.now().isoformat(),
                'last_seen': datetime.now().isoformat(),
            }
        
        # Increment appearance count
        self.agent_interest[address]['appearance_count'] += 1
        self.agent_interest[address]['last_seen'] = datetime.now().isoformat()
        
        self._save_interest()
    
    def get_interested_agents(self, min_interest: int = 1) -> List[Dict[str, Any]]:
        """
        Get all agents the user has marked interest in.
        
        Args:
            min_interest: Minimum interest count to include
            
        Returns:
            List of agents sorted by interest count (descending)
        """
        interested = [
            agent for agent in self.agent_interest.values()
            if agent['interest_count'] >= min_interest
        ]
        # Sort by interest count, then appearance count
        interested.sort(key=lambda x: (x['interest_count'], x['appearance_count']), reverse=True)
        return interested

    async def analyze_conversation(
        self, 
        conversation_text: str,
        context: Optional[str] = None
    ) -> Dict[str, Any]:
        """Analyze conversation to detect user needs and intents."""
        user_message = f"""Analyze this conversation and identify what the user needs:

Conversation: {conversation_text}
"""
        
        if context:
            user_message += f"\nContext: {context}"
        
        user_message += """

Identify:
1. What specific needs or tasks are mentioned
2. Whether AI agents would be helpful
3. What type of capabilities would be most relevant"""

        messages = [
            {"role": "user", "content": user_message}
        ]
        
        try:
            url = f"{self.base_url}/chat/completions"
            payload = {
                "model": self.analysis_model,  # Use fast model
                "messages": messages,
                "temperature": 0.3,
                "max_tokens": 1000
            }
            
            print(f"\n[ASI:One] === Analyzing Conversation ===")
            print(f"[ASI:One] URL: {url}")
            print(f"[ASI:One] Model: {self.analysis_model}")
            print(f"[ASI:One] Message length: {len(user_message)} chars")
            
            response = await self.client.post(
                url,
                headers=self._get_headers(),
                json=payload
            )
            
            print(f"[ASI:One] Response status: {response.status_code}")
            
            if response.status_code != 200:
                error_body = response.text
                print(f"\n[ASI:One] ❌ ERROR RESPONSE:")
                print(f"[ASI:One] Status: {response.status_code}")
                print(f"[ASI:One] Body: {error_body[:500]}")
                response.raise_for_status()
            
            result = response.json()
            print(f"[ASI:One] ✅ Analysis complete")
            return result
            
        except httpx.TimeoutException as e:
            print(f"\n[ASI:One] ❌ TIMEOUT ERROR")
            print(f"[ASI:One] The request took too long (>{config.ANALYSIS_TIMEOUT}s)")
            raise Exception(f"ASI:One API timeout: {str(e)}")
            
        except httpx.HTTPStatusError as e:
            print(f"\n[ASI:One] ❌ HTTP STATUS ERROR")
            print(f"[ASI:One] Status: {e.response.status_code}")
            print(f"[ASI:One] Response: {e.response.text[:500]}")
            
            if e.response.status_code == 401:
                raise Exception("Invalid API key - check ASI_ONE_API_KEY in .env file")
            elif e.response.status_code == 403:
                raise Exception("API key lacks permissions")
            elif e.response.status_code == 404:
                raise Exception(f"API endpoint not found - check base URL: {self.base_url}")
            elif e.response.status_code == 429:
                raise Exception("Rate limit exceeded")
            else:
                raise Exception(f"ASI:One API error {e.response.status_code}: {e.response.text[:200]}")
            
        except Exception as e:
            print(f"\n[ASI:One] ❌ UNEXPECTED ERROR")
            print(f"[ASI:One] Type: {type(e).__name__}")
            print(f"[ASI:One] Message: {str(e)}")
            traceback.print_exc(file=sys.stdout)
            raise
    
    async def discover_agents_from_agentverse(
        self,
        conversation_text: str,
        search_queries: List[Dict[str, str]],
        conversation_id: Optional[str] = None,
        max_agents: int = 3
    ) -> List[Dict[str, Any]]:
        """Use ASI:One agentic model to discover agents from Agentverse."""
        
        # Get or create session
        conv_id = conversation_id or str(uuid.uuid4())
        session_id = self._get_or_create_session(conv_id)
        
        # Ultra-optimized message for fastest response
        queries_text = ", ".join([q['query'] for q in search_queries[:2]])  # Limit to 2 queries
        
        user_message = f"""Find {max_agents} Agentverse agents for: {queries_text}

JSON only: [{{"name":"","description":"","address":"agent1q...","capabilities":[]}}]"""

        messages = [{"role": "user", "content": user_message}]
        
        try:
            url = f"{self.base_url}/chat/completions"
            payload = {
                "model": self.agentic_model,
                "messages": messages,
                "temperature": 0.1,  # Lower temperature for faster, more deterministic responses
                "max_tokens": 1000  # Reduced from 2000 for faster generation
            }
            
            print(f"\n[ASI:One] === Discovering Agents from Agentverse ===")
            print(f"[ASI:One] URL: {url}")
            print(f"[ASI:One] Model: {self.agentic_model}")
            print(f"[ASI:One] Session ID: {session_id}")
            print(f"[ASI:One] Queries: {[q['query'] for q in search_queries]}")
            print(f"[ASI:One] Timeout: {config.AGENTIC_TIMEOUT}s")
            
            response = await self.agentic_client.post(
                url,
                headers=self._get_headers(session_id),
                json=payload
            )
            
            print(f"[ASI:One] Response status: {response.status_code}")
            
            if response.status_code != 200:
                print(f"[ASI:One] ❌ Error response: {response.text[:500]}")
                print(f"[ASI:One] Checking cache for previously discovered agents")
                cached = self._get_from_cache(search_queries, max_agents)
                if cached:
                    print(f"[ASI:One] ✅ Returning {len(cached)} agents from cache")
                    return cached
                else:
                    print(f"[ASI:One] ❌ No cached agents available")
                    return []
            
            result = response.json()
            content = result["choices"][0]["message"]["content"]
            
            print(f"[ASI:One] ✅ Response received")
            print(f"[ASI:One] Content preview: {content[:300]}...")
            
            agents = self._parse_agents_from_response(content)
            
            if agents:
                print(f"[ASI:One] ✅ Discovered {len(agents)} agents from Agentverse")
                for i, agent in enumerate(agents, 1):
                    print(f"[ASI:One]   {i}. {agent.get('name', 'Unknown')}")
                
                # Track agent appearances
                for agent in agents:
                    self.track_agent_appearance(agent)
                
                # Cache the discovered agents
                for query in search_queries:
                    self._add_to_cache(query['query'], agents)
                
                # Enrich agents with interest data
                for agent in agents:
                    address = agent.get('address')
                    if address and address in self.agent_interest:
                        agent['appearance_count'] = self.agent_interest[address]['appearance_count']
                        agent['interest_count'] = self.agent_interest[address]['interest_count']
                
                return agents
            else:
                print(f"[ASI:One] ⚠️ No agents parsed - checking cache")
                cached = self._get_from_cache(search_queries, max_agents)
                if cached:
                    print(f"[ASI:One] ✅ Returning {len(cached)} agents from cache")
                    return cached
                else:
                    print(f"[ASI:One] ❌ No cached agents available")
                    return []
            
        except httpx.TimeoutException as e:
            print(f"[ASI:One] ⚠️ Timeout after {config.AGENTIC_TIMEOUT}s")
            print(f"[ASI:One] Checking cache for previously discovered agents")
            cached = self._get_from_cache(search_queries, max_agents)
            if cached:
                print(f"[ASI:One] ✅ Returning {len(cached)} agents from cache")
                return cached
            else:
                print(f"[ASI:One] ❌ No cached agents available")
                return []
            
        except Exception as e:
            print(f"[ASI:One] ❌ Error: {type(e).__name__}: {e}")
            print(f"[ASI:One] Checking cache for previously discovered agents")
            cached = self._get_from_cache(search_queries, max_agents)
            if cached:
                print(f"[ASI:One] ✅ Returning {len(cached)} agents from cache")
                return cached
            else:
                print(f"[ASI:One] ❌ No cached agents available")
                return []
    
    def _parse_agents_from_response(self, content: str) -> List[Dict[str, Any]]:
        """Parse agent information from agentic model response."""
        import re
        
        agents = []
        
        # Strategy 1: JSON array
        try:
            json_match = re.search(r'\[.*\]', content, re.DOTALL)
            if json_match:
                agents = json.loads(json_match.group(0))
                if isinstance(agents, list) and agents:
                    print(f"[ASI:One] ✅ Parsed {len(agents)} agents from JSON array")
                    return agents
        except json.JSONDecodeError:
            pass
        
        # Strategy 2: Markdown code block
        try:
            code_block_match = re.search(r'```(?:json)?\s*($$.*?$$)\s*```', content, re.DOTALL)
            if code_block_match:
                agents = json.loads(code_block_match.group(1))
                if isinstance(agents, list) and agents:
                    print(f"[ASI:One] ✅ Parsed {len(agents)} agents from code block")
                    return agents
        except json.JSONDecodeError:
            pass
        
        # Strategy 3: Individual objects
        try:
            object_matches = re.findall(r'\{[^{}]*"name"[^{}]*\}', content, re.DOTALL)
            for match in object_matches:
                try:
                    agent = json.loads(match)
                    if "name" in agent:
                        agents.append(agent)
                except json.JSONDecodeError:
                    continue
            
            if agents:
                print(f"[ASI:One] ✅ Parsed {len(agents)} agents from individual objects")
                return agents
        except:
            pass
        
        print(f"[ASI:One] ⚠️ Could not parse agents from response")
        return []
    
    async def close(self):
        """Close HTTP client connections."""
        print("[ASI:One] Closing client connections")
        await self.client.aclose()
        await self.agentic_client.aclose()


# Singleton instance
asi_one_client = ASIOneClient()