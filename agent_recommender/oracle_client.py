"""Oracle Database client for agent storage."""
import oracledb
import json
import os
from typing import List, Dict, Any, Optional
from datetime import datetime
from config import config


class OracleClient:
    """Client for Oracle Database operations."""
    
    def __init__(self):
        self.user = os.getenv('ORACLE_USER')
        self.password = os.getenv('ORACLE_PASSWORD')
        self.dsn = os.getenv('ORACLE_DSN')
        self.wallet_location = os.getenv('ORACLE_WALLET_LOCATION', './wallet')
        self.wallet_password = os.getenv('ORACLE_WALLET_PASSWORD')
        
        self.pool = None
        self._initialized = False
        
        print(f"[Oracle] Initializing Oracle client")
        print(f"[Oracle] User: {self.user}")
        print(f"[Oracle] DSN: {self.dsn}")
        print(f"[Oracle] Wallet location: {self.wallet_location}")
    
    async def initialize(self):
        """Initialize the Oracle connection pool."""
        if self._initialized:
            return
        
        try:
            # Configure Oracle wallet for secure connection
            if self.wallet_location and os.path.exists(self.wallet_location):
                oracledb.init_oracle_client(config_dir=self.wallet_location)
                print(f"[Oracle] Initialized Oracle client with wallet from {self.wallet_location}")
            
            # Create connection pool
            self.pool = oracledb.create_pool(
                user=self.user,
                password=self.password,
                dsn=self.dsn,
                min=2,
                max=10,
                increment=1,
                threaded=True
            )
            
            self._initialized = True
            print(f"[Oracle] ✅ Connection pool created successfully")
            
            # Test connection
            await self._test_connection()
            
        except Exception as e:
            print(f"[Oracle] ❌ Failed to initialize: {e}")
            raise
    
    async def _test_connection(self):
        """Test the database connection."""
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            cursor.execute("SELECT 'Connection successful' FROM DUAL")
            result = cursor.fetchone()
            cursor.close()
            connection.close()
            print(f"[Oracle] ✅ Connection test: {result[0]}")
        except Exception as e:
            print(f"[Oracle] ❌ Connection test failed: {e}")
            raise
    
    async def save_agent_cache(self, query: str, agent: Dict[str, Any]):
        """Save an agent to the cache table."""
        if not self._initialized:
            await self.initialize()
        
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            
            # Insert or update agent cache
            sql = """
            MERGE INTO agent_cache ac
            USING (SELECT :1 as query, :2 as address FROM DUAL) src
            ON (ac.query = src.query AND ac.address = src.address)
            WHEN MATCHED THEN
                UPDATE SET 
                    name = :3,
                    description = :4,
                    capabilities = :5,
                    cached_at = SYSTIMESTAMP
            WHEN NOT MATCHED THEN
                INSERT (query, address, name, description, capabilities, cached_at)
                VALUES (:1, :2, :3, :4, :5, SYSTIMESTAMP)
            """
            
            cursor.execute(sql, [
                query.lower().strip(),
                agent.get('address', ''),
                agent.get('name', ''),
                agent.get('description', ''),
                json.dumps(agent.get('capabilities', []))
            ])
            
            connection.commit()
            cursor.close()
            connection.close()
            
            print(f"[Oracle] ✅ Saved agent '{agent.get('name')}' to cache for query '{query}'")
            
        except Exception as e:
            print(f"[Oracle] ❌ Error saving agent cache: {e}")
            raise
    
    async def get_agent_cache(self, queries: List[str], max_agents: int) -> List[Dict[str, Any]]:
        """Retrieve agents from cache based on queries."""
        if not self._initialized:
            await self.initialize()
        
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            
            # Build query with IN clause
            query_list = [q.lower().strip() for q in queries]
            placeholders = ','.join([f':q{i}' for i in range(len(query_list))])
            
            sql = f"""
            SELECT query, address, name, description, capabilities, cached_at
            FROM agent_cache
            WHERE query IN ({placeholders})
            ORDER BY cached_at DESC
            FETCH FIRST :max_agents ROWS ONLY
            """
            
            params = {f'q{i}': q for i, q in enumerate(query_list)}
            params['max_agents'] = max_agents
            
            cursor.execute(sql, params)
            
            agents = []
            for row in cursor:
                agent = {
                    'query': row[0],
                    'address': row[1],
                    'name': row[2],
                    'description': row[3],
                    'capabilities': json.loads(row[4]) if row[4] else [],
                    'cached_at': row[5].isoformat() if row[5] else None,
                    'source': 'cache'
                }
                agents.append(agent)
            
            cursor.close()
            connection.close()
            
            print(f"[Oracle] ✅ Retrieved {len(agents)} agents from cache")
            return agents
            
        except Exception as e:
            print(f"[Oracle] ❌ Error retrieving agent cache: {e}")
            return []
    
    async def save_agent_interest(self, agent: Dict[str, Any], interest_type: str = 'appearance'):
        """
        Track agent interest or appearance.
        
        Args:
            agent: Agent data
            interest_type: 'appearance' or 'interest'
        """
        if not self._initialized:
            await self.initialize()
        
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            
            address = agent.get('address', '')
            
            # Check if agent exists
            cursor.execute(
                "SELECT appearance_count, interest_count FROM agent_interest WHERE address = :1",
                [address]
            )
            result = cursor.fetchone()
            
            if result:
                # Update existing record
                if interest_type == 'appearance':
                    sql = """
                    UPDATE agent_interest 
                    SET appearance_count = appearance_count + 1,
                        last_seen = SYSTIMESTAMP
                    WHERE address = :1
                    """
                else:  # interest
                    sql = """
                    UPDATE agent_interest 
                    SET interest_count = interest_count + 1,
                        last_seen = SYSTIMESTAMP
                    WHERE address = :1
                    """
                cursor.execute(sql, [address])
            else:
                # Insert new record
                appearance_count = 1 if interest_type == 'appearance' else 0
                interest_count = 1 if interest_type == 'interest' else 0
                
                sql = """
                INSERT INTO agent_interest 
                (address, name, description, capabilities, appearance_count, interest_count, first_seen, last_seen)
                VALUES (:1, :2, :3, :4, :5, :6, SYSTIMESTAMP, SYSTIMESTAMP)
                """
                
                cursor.execute(sql, [
                    address,
                    agent.get('name', ''),
                    agent.get('description', ''),
                    json.dumps(agent.get('capabilities', [])),
                    appearance_count,
                    interest_count
                ])
            
            connection.commit()
            cursor.close()
            connection.close()
            
            print(f"[Oracle] ✅ Tracked {interest_type} for agent '{agent.get('name')}'")
            
        except Exception as e:
            print(f"[Oracle] ❌ Error saving agent interest: {e}")
            raise
    
    async def get_interested_agents(self, min_interest: int = 1) -> List[Dict[str, Any]]:
        """Get agents the user has marked interest in."""
        if not self._initialized:
            await self.initialize()
        
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            
            sql = """
            SELECT address, name, description, capabilities, 
                   appearance_count, interest_count, first_seen, last_seen
            FROM agent_interest
            WHERE interest_count >= :1
            ORDER BY interest_count DESC, appearance_count DESC
            """
            
            cursor.execute(sql, [min_interest])
            
            agents = []
            for row in cursor:
                agent = {
                    'address': row[0],
                    'name': row[1],
                    'description': row[2],
                    'capabilities': json.loads(row[3]) if row[3] else [],
                    'appearance_count': row[4],
                    'interest_count': row[5],
                    'first_seen': row[6].isoformat() if row[6] else None,
                    'last_seen': row[7].isoformat() if row[7] else None
                }
                agents.append(agent)
            
            cursor.close()
            connection.close()
            
            print(f"[Oracle] ✅ Retrieved {len(agents)} interested agents")
            return agents
            
        except Exception as e:
            print(f"[Oracle] ❌ Error retrieving interested agents: {e}")
            return []
    
    async def get_agent_interest_data(self, address: str) -> Optional[Dict[str, Any]]:
        """Get interest data for a specific agent."""
        if not self._initialized:
            await self.initialize()
        
        try:
            connection = self.pool.acquire()
            cursor = connection.cursor()
            
            sql = """
            SELECT appearance_count, interest_count
            FROM agent_interest
            WHERE address = :1
            """
            
            cursor.execute(sql, [address])
            result = cursor.fetchone()
            
            cursor.close()
            connection.close()
            
            if result:
                return {
                    'appearance_count': result[0],
                    'interest_count': result[1]
                }
            return None
            
        except Exception as e:
            print(f"[Oracle] ❌ Error retrieving agent interest data: {e}")
            return None
    
    async def close(self):
        """Close the connection pool."""
        if self.pool:
            self.pool.close()
            print("[Oracle] ✅ Connection pool closed")


# Singleton instance
oracle_client = OracleClient()
