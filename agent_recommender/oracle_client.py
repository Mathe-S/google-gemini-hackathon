"""Oracle Database client for agent storage."""
import oracledb
import json
import os
from typing import List, Dict, Any, Optional
from datetime import datetime


class OracleClient:
    """Client for Oracle Database operations using thin mode."""
    
    def __init__(self):
        self.user = os.getenv('ORACLE_USER')
        self.password = os.getenv('ORACLE_PASSWORD')
        self.dsn = os.getenv('ORACLE_DSN')
        self.wallet_location = os.getenv('ORACLE_WALLET_LOCATION', './wallet')
        self.wallet_password = os.getenv('ORACLE_WALLET_PASSWORD', '')
        
        self.connection = None
        self._initialized = False
        
        print(f"[Oracle] Initializing Oracle client")
        print(f"[Oracle] User: {self.user}")
        print(f"[Oracle] DSN: {self.dsn}")
        print(f"[Oracle] Wallet location: {self.wallet_location}")

    async def initialize(self):
        """Initialize Oracle connection in THIN mode (no client library needed)"""
        if self._initialized:
            return
        
        try:
            # ✅ THIN MODE - No init_oracle_client() call needed!
            
            # For Autonomous Database with wallet
            self.connection = await oracledb.connect_async(
                user=self.user,
                password=self.password,
                dsn=self.dsn,
                config_dir=self.wallet_location,  # This works in thin mode
                wallet_location=self.wallet_location,
                wallet_password=self.wallet_password  # Add password if wallet is encrypted
            )
            
            self._initialized = True
            print(f"[Oracle] ✅ Connected successfully (thin mode)")
            print(f"[Oracle] Version: {self.connection.version}")
            
        except Exception as e:
            print(f"[Oracle] ❌ Failed to initialize: {e}")
            raise
    
    async def save_agent_cache(self, query: str, agent: Dict[str, Any]):
        """Save an agent to the cache table."""
        if not self._initialized:
            await self.initialize()
        
        try:
            cursor = self.connection.cursor()
            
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
            
            await cursor.execute(sql, [
                query.lower().strip(),
                agent.get('address', ''),
                agent.get('name', ''),
                agent.get('description', ''),
                json.dumps(agent.get('capabilities', []))
            ])
            
            await self.connection.commit()
            await cursor.close()
            
            print(f"[Oracle] ✅ Saved agent '{agent.get('name')}' to cache for query '{query}'")
            
        except Exception as e:
            print(f"[Oracle] ❌ Error saving agent cache: {e}")
            raise
    
    async def get_agent_cache(self, queries: List[str], max_agents: int) -> List[Dict[str, Any]]:
        """Retrieve agents from cache based on queries."""
        if not self._initialized:
            await self.initialize()
        
        try:
            cursor = self.connection.cursor()
            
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
            
            await cursor.execute(sql, params)
            
            agents = []
            async for row in cursor:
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
            
            await cursor.close()
            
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
            cursor = self.connection.cursor()
            
            address = agent.get('address', '')
            
            # Check if agent exists
            await cursor.execute(
                "SELECT appearance_count, interest_count FROM agent_interest WHERE address = :1",
                [address]
            )
            result = await cursor.fetchone()
            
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
                await cursor.execute(sql, [address])
            else:
                # Insert new record
                appearance_count = 1 if interest_type == 'appearance' else 0
                interest_count = 1 if interest_type == 'interest' else 0
                
                sql = """
                INSERT INTO agent_interest 
                (address, name, description, capabilities, appearance_count, interest_count, first_seen, last_seen)
                VALUES (:1, :2, :3, :4, :5, :6, SYSTIMESTAMP, SYSTIMESTAMP)
                """
                
                await cursor.execute(sql, [
                    address,
                    agent.get('name', ''),
                    agent.get('description', ''),
                    json.dumps(agent.get('capabilities', [])),
                    appearance_count,
                    interest_count
                ])
            
            await self.connection.commit()
            await cursor.close()
            
            print(f"[Oracle] ✅ Tracked {interest_type} for agent '{agent.get('name')}'")
            
        except Exception as e:
            print(f"[Oracle] ❌ Error saving agent interest: {e}")
            raise
    
    async def get_interested_agents(self, min_interest: int = 1) -> List[Dict[str, Any]]:
        """Get agents the user has marked interest in."""
        if not self._initialized:
            await self.initialize()
        
        try:
            cursor = self.connection.cursor()
            
            sql = """
            SELECT address, name, description, capabilities, 
                   appearance_count, interest_count, first_seen, last_seen
            FROM agent_interest
            WHERE interest_count >= :1
            ORDER BY interest_count DESC, appearance_count DESC
            """
            
            await cursor.execute(sql, [min_interest])
            
            agents = []
            async for row in cursor:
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
            
            await cursor.close()
            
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
            cursor = self.connection.cursor()
            
            sql = """
            SELECT appearance_count, interest_count
            FROM agent_interest
            WHERE address = :1
            """
            
            await cursor.execute(sql, [address])
            result = await cursor.fetchone()
            
            await cursor.close()
            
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
        """Close Oracle connection"""
        if self.connection:
            await self.connection.close()
            print("[Oracle] ✅ Connection closed")


# Singleton instance
oracle_client = OracleClient()