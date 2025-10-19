"""Test client for Agent Recommender service."""
import asyncio
import httpx
import json


async def test_analyze_endpoint():
    """Test the /api/analyze endpoint."""
    print("🧪 Testing /api/analyze endpoint...\n")
    
    test_cases = [
        {
            "name": "Weather and Translation",
            "text": "We need to check the weather in Tokyo and translate our presentation to Japanese",
            "context": "International conference planning"
        },
        {
            "name": "Data Analysis",
            "text": "Can someone analyze this sales data and create visualizations for the quarterly report?",
            "context": "Business meeting"
        },
        {
            "name": "General Discussion",
            "text": "I think we should meet again next Tuesday. Does that work for everyone?",
            "context": "Team standup"
        }
    ]
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        for test_case in test_cases:
            print(f"📝 Test: {test_case['name']}")
            print(f"Input: {test_case['text']}\n")
            
            try:
                response = await client.post(
                    "http://localhost:8001/api/analyze",
                    json={
                        "text": test_case["text"],
                        "context": test_case["context"],
                        "max_agents": 5
                    }
                )
                response.raise_for_status()
                
                result = response.json()
                print("✅ Response:")
                print(json.dumps(result, indent=2))
                print("\n" + "="*80 + "\n")
                
            except httpx.HTTPError as e:
                print(f"❌ Error: {e}")
                print("\n" + "="*80 + "\n")


async def test_example_endpoint():
    """Test the /api/test endpoint."""
    print("🧪 Testing /api/test endpoint...\n")
    
    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            response = await client.post("http://localhost:8001/api/test")
            response.raise_for_status()
            
            result = response.json()
            print("✅ Response:")
            print(json.dumps(result, indent=2))
            print("\n")
            
        except httpx.HTTPError as e:
            print(f"❌ Error: {e}\n")


async def test_websocket():
    """Test the WebSocket endpoint."""
    print("🧪 Testing WebSocket /ws/transcription...\n")
    
    try:
        import websockets
        
        async with websockets.connect("ws://localhost:8001/ws/transcription") as websocket:
            # Simulate transcription chunks
            chunks = [
                {"text": "We need to", "is_final": False},
                {"text": "We need to check the weather", "is_final": False},
                {"text": "We need to check the weather in Tokyo", "is_final": True},
                {"text": "and translate", "is_final": False},
                {"text": "and translate our presentation to Japanese", "is_final": True},
            ]
            
            for chunk in chunks:
                print(f"📤 Sending: {chunk['text']}")
                await websocket.send(json.dumps(chunk))
                
                # Wait for response on final chunks
                if chunk["is_final"]:
                    try:
                        response = await asyncio.wait_for(websocket.recv(), timeout=30.0)
                        result = json.loads(response)
                        print(f"📥 Received: {result['type']}")
                        if result['type'] == 'recommendation':
                            print(json.dumps(result['data'], indent=2))
                        print()
                    except asyncio.TimeoutError:
                        print("⏱️  No response (timeout)\n")
                
                await asyncio.sleep(0.5)
            
            print("✅ WebSocket test completed\n")
            
    except ImportError:
        print("⚠️  websockets package not installed. Run: pip install websockets\n")
    except Exception as e:
        print(f"❌ WebSocket error: {e}\n")


async def main():
    """Run all tests."""
    print("🚀 Agent Recommender Service Test Suite\n")
    print("="*80 + "\n")
    
    # Test health check
    print("🏥 Testing health check...\n")
    async with httpx.AsyncClient() as client:
        try:
            response = await client.get("http://localhost:8001/")
            print(f"✅ Service is running: {response.json()}\n")
            print("="*80 + "\n")
        except httpx.ConnectError:
            print("❌ Service is not running. Start it with: python main.py\n")
            return
    
    # Run tests
    await test_example_endpoint()
    print("="*80 + "\n")
    
    await test_analyze_endpoint()
    
    await test_websocket()


if __name__ == "__main__":
    asyncio.run(main())
