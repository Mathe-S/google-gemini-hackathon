-- Oracle Database Schema for Agent Recommender Service
-- This script creates the necessary tables for storing agent cache and interest tracking

-- Drop tables if they exist (for clean re-initialization)
BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE agent_cache CASCADE CONSTRAINTS';
EXCEPTION
   WHEN OTHERS THEN
      IF SQLCODE != -942 THEN
         RAISE;
      END IF;
END;
/

BEGIN
   EXECUTE IMMEDIATE 'DROP TABLE agent_interest CASCADE CONSTRAINTS';
EXCEPTION
   WHEN OTHERS THEN
      IF SQLCODE != -942 THEN
         RAISE;
      END IF;
END;
/

-- Table for caching discovered agents
CREATE TABLE agent_cache (
    id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    query VARCHAR2(500) NOT NULL,
    address VARCHAR2(200) NOT NULL,
    name VARCHAR2(500),
    description CLOB,
    capabilities CLOB,  -- JSON array stored as CLOB
    cached_at TIMESTAMP DEFAULT SYSTIMESTAMP,
    CONSTRAINT uk_agent_cache UNIQUE (query, address)
);

-- Indexes for agent_cache
CREATE INDEX idx_agent_cache_query ON agent_cache(query);
CREATE INDEX idx_agent_cache_address ON agent_cache(address);
CREATE INDEX idx_agent_cache_cached_at ON agent_cache(cached_at);

-- Table for tracking agent interest and appearances
CREATE TABLE agent_interest (
    id NUMBER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    address VARCHAR2(200) NOT NULL UNIQUE,
    name VARCHAR2(500),
    description CLOB,
    capabilities CLOB,  -- JSON array stored as CLOB
    appearance_count NUMBER DEFAULT 0,
    interest_count NUMBER DEFAULT 0,
    first_seen TIMESTAMP DEFAULT SYSTIMESTAMP,
    last_seen TIMESTAMP DEFAULT SYSTIMESTAMP
);

-- Indexes for agent_interest
CREATE INDEX idx_agent_interest_address ON agent_interest(address);
CREATE INDEX idx_agent_interest_counts ON agent_interest(interest_count DESC, appearance_count DESC);
CREATE INDEX idx_agent_interest_last_seen ON agent_interest(last_seen);

-- Comments for documentation
COMMENT ON TABLE agent_cache IS 'Stores cached agent discoveries mapped to search queries';
COMMENT ON COLUMN agent_cache.query IS 'The search query or category that led to discovering this agent';
COMMENT ON COLUMN agent_cache.address IS 'Unique agent address (e.g., agent1q...)';
COMMENT ON COLUMN agent_cache.capabilities IS 'JSON array of agent capabilities';

COMMENT ON TABLE agent_interest IS 'Tracks user interest and agent appearance frequency';
COMMENT ON COLUMN agent_interest.appearance_count IS 'Number of times agent appeared in search results';
COMMENT ON COLUMN agent_interest.interest_count IS 'Number of times user marked interest in this agent';

-- Grant permissions (adjust as needed for your user)
-- GRANT SELECT, INSERT, UPDATE, DELETE ON agent_cache TO your_app_user;
-- GRANT SELECT, INSERT, UPDATE, DELETE ON agent_interest TO your_app_user;

COMMIT;

-- Verification queries
SELECT 'agent_cache table created' AS status FROM agent_cache WHERE 1=0;
SELECT 'agent_interest table created' AS status FROM agent_interest WHERE 1=0;

-- Display table structure
SELECT 'Schema initialization complete' AS message FROM DUAL;
