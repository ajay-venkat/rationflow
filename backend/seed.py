from database import SessionLocal, engine, Base
from models import Shop, User, Inventory, Booking
import datetime

def seed_db():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    
    if db.query(Shop).first():
        print("Database already seeded.")
        return

    print("Seeding shops...")
    shops = [
        Shop(name="FPS Anna Nagar", location="Anna Nagar, Chennai", max_capacity_per_hour=30, lat=13.0878, lng=80.2184),
        Shop(name="FPS T Nagar", location="T Nagar, Chennai", max_capacity_per_hour=40, lat=13.0418, lng=80.2341),
        Shop(name="FPS Velachery", location="Velachery, Chennai", max_capacity_per_hour=25, lat=12.9792, lng=80.2210),
        Shop(name="FPS Adyar", location="Adyar, Chennai", max_capacity_per_hour=20, lat=13.0033, lng=80.2555),
        Shop(name="FPS Tambaram", location="Tambaram, Chennai", max_capacity_per_hour=50, lat=12.9249, lng=80.1000)
    ]
    db.add_all(shops)
    db.commit()
    
    # Generate random inventory
    print("Seeding inventory...")
    for shop in shops:
        db.add(Inventory(shop_id=shop.id, commodity="rice", current_stock_kg=1500.0))
        db.add(Inventory(shop_id=shop.id, commodity="wheat", current_stock_kg=800.0))
        db.add(Inventory(shop_id=shop.id, commodity="sugar", current_stock_kg=400.0))
    
    db.commit()
    print("Database seeded successfully.")

if __name__ == "__main__":
    seed_db()
