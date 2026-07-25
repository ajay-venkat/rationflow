import uuid
from sqlalchemy import Column, String, Integer, Float, DateTime, ForeignKey, Date
from database import Base
import datetime

class Shop(Base):
    __tablename__ = "shops"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    location = Column(String, nullable=False)
    max_capacity_per_hour = Column(Integer, nullable=False)
    lat = Column(Float)
    lng = Column(Float)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class User(Base):
    __tablename__ = "users"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    phone_number = Column(String, unique=True, nullable=False)
    ration_card_number = Column(String, unique=True)
    role = Column(String, default="customer")
    shop_id = Column(String, ForeignKey("shops.id"))
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Booking(Base):
    __tablename__ = "bookings"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"))
    shop_id = Column(String, ForeignKey("shops.id"))
    booking_date = Column(Date, nullable=False)
    slot_start = Column(DateTime, nullable=False)
    slot_end = Column(DateTime, nullable=False)
    status = Column(String, default="booked")
    wait_time_estimate = Column(Integer)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Inventory(Base):
    __tablename__ = "inventory"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    shop_id = Column(String, ForeignKey("shops.id"))
    commodity = Column(String, nullable=False)
    current_stock_kg = Column(Float, default=0)
    last_updated = Column(DateTime, default=datetime.datetime.utcnow)

class Prediction(Base):
    __tablename__ = "predictions"
    
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    shop_id = Column(String, ForeignKey("shops.id"))
    commodity = Column(String, nullable=False)
    predicted_demand_kg = Column(Float, nullable=False)
    lower_bound = Column(Float)
    upper_bound = Column(Float)
    target_date = Column(Date, nullable=False)
    confidence_score = Column(Float)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class Notification(Base):
    __tablename__ = "notifications"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id"))
    title = Column(String, nullable=False)
    message = Column(String, nullable=False)
    is_read = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class AuditLog(Base):
    __tablename__ = "audit_logs"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    action = Column(String, nullable=False)
    actor_id = Column(String, nullable=False)
    target_id = Column(String, nullable=False)
    details = Column(String)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class FraudFlag(Base):
    __tablename__ = "fraud_flags"
    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    entity_type = Column(String, nullable=False) 
    entity_id = Column(String, nullable=False)
    reason = Column(String, nullable=False)
    status = Column(String, default="pending")
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
