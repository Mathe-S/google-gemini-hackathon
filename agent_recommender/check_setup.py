"""Quick setup checker for Agent Recommender service."""
import os
import sys


def check_python_version():
    """Check if Python version is adequate."""
    version = sys.version_info
    if version.major >= 3 and version.minor >= 8:
        print(f"✅ Python {version.major}.{version.minor}.{version.micro}")
        return True
    else:
        print(f"❌ Python {version.major}.{version.minor}.{version.micro} (need 3.8+)")
        return False


def check_env_file():
    """Check if .env file exists and has API key."""
    if not os.path.exists(".env"):
        print("❌ .env file not found")
        print("   Run: copy .env.example .env")
        return False
    
    print("✅ .env file exists")
    
    # Check if API key is set
    with open(".env", "r") as f:
        content = f.read()
        if "ASI_ONE_API_KEY=your_asi_one_api_key_here" in content or "ASI_ONE_API_KEY=" not in content:
            print("⚠️  ASI_ONE_API_KEY not configured in .env")
            return False
    
    print("✅ ASI_ONE_API_KEY is configured")
    return True


def check_dependencies():
    """Check if required packages are installed."""
    required = ["fastapi", "uvicorn", "httpx", "pydantic", "python-dotenv"]
    missing = []
    
    for package in required:
        try:
            __import__(package)
            print(f"✅ {package} installed")
        except ImportError:
            print(f"❌ {package} not installed")
            missing.append(package)
    
    if missing:
        print("\n   Run: pip install -r requirements.txt")
        return False
    
    return True


def check_port():
    """Check if port 8001 is available."""
    import socket
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    result = sock.connect_ex(('localhost', 8001))
    sock.close()
    
    if result == 0:
        print("⚠️  Port 8001 is already in use")
        print("   Either stop the existing service or change PORT in .env")
        return False
    else:
        print("✅ Port 8001 is available")
        return True


def main():
    """Run all checks."""
    print("🔍 Checking Agent Recommender Setup")
    print("=" * 50)
    print()
    
    checks = [
        ("Python Version", check_python_version),
        ("Environment File", check_env_file),
        ("Dependencies", check_dependencies),
        ("Port Availability", check_port),
    ]
    
    results = []
    for name, check_func in checks:
        print(f"\n{name}:")
        results.append(check_func())
    
    print("\n" + "=" * 50)
    
    if all(results):
        print("✅ All checks passed! Ready to start the service.")
        print("\nRun: python main.py")
    else:
        print("❌ Some checks failed. Please fix the issues above.")
        print("\nSee QUICK_START.md for detailed instructions.")
    
    print()


if __name__ == "__main__":
    main()
