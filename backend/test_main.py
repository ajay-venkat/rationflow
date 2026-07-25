from fastapi.testclient import TestClient
from main import app, generate_daily_slots
from database import Base, engine, SessionLocal
from models import Shop, Booking, User
import datetime
import pytest

client = TestClient(app)

@pytest.fixture(scope="module")
def setup_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    shop = db.query(Shop).filter(Shop.name == "Test Shop").first()
    if not shop:
        shop = Shop(id="test-shop-1", name="Test Shop", location="Test", max_capacity_per_hour=40, lat=0.0, lng=0.0)
        db.add(shop)
        
    user = db.query(User).filter(User.phone_number == "1234567890").first()
    if not user:
        user = User(id="test-user-1", phone_number="1234567890")
        db.add(user)
        
    db.commit()
    yield db
    # Teardown
    db.query(Booking).delete()
    db.query(User).filter(User.id == "test-user-1").delete()
    db.query(Shop).filter(Shop.id == "test-shop-1").delete()
    db.commit()
    db.close()

def test_get_shops(setup_db):
    response = client.get("/shops")
    assert response.status_code == 200
    assert len(response.json()) > 0

def test_generate_daily_slots(setup_db):
    shop = setup_db.query(Shop).filter(Shop.id == "test-shop-1").first()
    date = datetime.date(2025, 1, 1)
    slots = generate_daily_slots(date, shop, setup_db)
    
    assert len(slots) == 18 # 9 AM to 6 PM is 9 hours = 18 30-min slots
    assert slots[0]["slot_start"].hour == 9
    
def test_book_slot(setup_db):
    date_str = "2025-01-01"
    time_str = "2025-01-01T09:00:00"
    
    response = client.post("/book", json={
        "user_id": "test-user-1",
        "shop_id": "test-shop-1",
        "booking_date": date_str,
        "preferred_slot_start": time_str
    })
    
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "booked"
    assert data["allocated_slot_start"] == time_str
    
def test_wait_estimate(setup_db):
    response = client.get("/wait-estimate?shop_id=test-shop-1")
    assert response.status_code == 200
    data = response.json()
    assert "current_wait_estimate" in data
