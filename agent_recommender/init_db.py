"""Initialize Oracle database schema for Agent Recommender."""
import oracledb
import os
from dotenv import load_dotenv

# Load environment variables
load_dotenv()

def init_schema():
    """Initialize the Oracle database schema."""
    user = os.getenv('ORACLE_USER')
    password = os.getenv('ORACLE_PASSWORD')
    dsn = os.getenv('ORACLE_DSN')
    wallet_location = os.getenv('ORACLE_WALLET_LOCATION', './wallet')
    
    print("=" * 60)
    print("Oracle Database Schema Initialization")
    print("=" * 60)
    print(f"User: {user}")
    print(f"DSN: {dsn}")
    print(f"Wallet: {wallet_location}")
    print()
    
    try:
        # Initialize Oracle client with wallet
        if wallet_location and os.path.exists(wallet_location):
            oracledb.init_oracle_client(config_dir=wallet_location)
            print(f"✅ Initialized Oracle client with wallet from {wallet_location}")
        
        # Connect to database
        connection = oracledb.connect(
            user=user,
            password=password,
            dsn=dsn
        )
        print(f"✅ Connected to Oracle database")
        
        cursor = connection.cursor()
        
        # Read SQL script
        with open('init_oracle_schema.sql', 'r') as f:
            sql_script = f.read()
        
        # Split by statement delimiter and execute
        statements = sql_script.split('/')
        
        for i, statement in enumerate(statements, 1):
            statement = statement.strip()
            if statement and not statement.startswith('--'):
                try:
                    cursor.execute(statement)
                    print(f"✅ Executed statement {i}")
                except Exception as e:
                    # Some statements might fail (like DROP if table doesn't exist)
                    # Only show errors that aren't expected
                    if 'ORA-00942' not in str(e):  # Table doesn't exist error
                        print(f"⚠️  Statement {i}: {e}")
        
        connection.commit()
        print()
        print("=" * 60)
        print("✅ Schema initialization completed successfully!")
        print("=" * 60)
        print()
        print("Tables created:")
        print("  - agent_cache: Stores cached agent discoveries")
        print("  - agent_interest: Tracks user interest and appearances")
        print()
        
        # Verify tables
        cursor.execute("""
            SELECT table_name 
            FROM user_tables 
            WHERE table_name IN ('AGENT_CACHE', 'AGENT_INTEREST')
            ORDER BY table_name
        """)
        
        tables = cursor.fetchall()
        print("Verified tables:")
        for table in tables:
            print(f"  ✓ {table[0]}")
        
        cursor.close()
        connection.close()
        
    except Exception as e:
        print(f"❌ Error: {e}")
        raise

if __name__ == "__main__":
    init_schema()
