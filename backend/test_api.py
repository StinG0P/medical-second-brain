from fastapi.testclient import TestClient
from main import app

client = TestClient(app)

def test_read_main():
    response = client.get("/")
    print(f"Root status: {response.status_code}")
    print(f"Root response: {response.json()}")
    assert response.status_code == 200
    assert response.json() == {"message": "Medical Brain Active"}

def test_health():
    response = client.get("/health")
    print(f"Health status: {response.status_code}")
    print(f"Health response: {response.json()}")
    assert response.status_code == 200
    assert response.json() == {"status": "ok"}

if __name__ == "__main__":
    try:
        test_read_main()
        print("Root test passed")
        test_health()
        print("Health test passed")
    except AssertionError as e:
        print(f"Test failed: {e}")
    except Exception as e:
        print(f"Error: {e}")
