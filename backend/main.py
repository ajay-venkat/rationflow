from fastapi import FastAPI, Depends, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from sqlalchemy import func
from pydantic import BaseModel
import datetime
import math
import random
from typing import List, Optional

from database import get_db
from models import Shop, User, Booking, Inventory, Prediction, Notification, AuditLog, FraudFlag

app = FastAPI(title="RationFlow API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pydantic Schemas
class ShopResponse(BaseModel):
    id: str
    name: str
    location: str
    max_capacity_per_hour: int
    lat: float
    lng: float

    class Config:
        from_attributes = True

class SlotResponse(BaseModel):
    slot_start: datetime.datetime
    slot_end: datetime.datetime
    available_capacity: int
    wait_time_estimate: int

class BookRequest(BaseModel):
    user_id: str
    shop_id: str
    booking_date: datetime.date
    preferred_slot_start: datetime.datetime

class BookResponse(BaseModel):
    booking_id: str
    allocated_slot_start: datetime.datetime
    allocated_slot_end: datetime.datetime
    wait_time_estimate: int
    status: str

class ForecastResponse(BaseModel):
    commodity: str
    target_date: datetime.date
    predicted_demand_kg: float
    lower_bound: Optional[float] = None
    upper_bound: Optional[float] = None
    confidence_score: float

    class Config:
        from_attributes = True

class NotificationResponse(BaseModel):
    id: str
    title: str
    message: str
    is_read: int
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class AuditLogResponse(BaseModel):
    id: str
    action: str
    actor_id: str
    target_id: str
    details: Optional[str]
    created_at: datetime.datetime

    class Config:
        from_attributes = True

class FraudFlagResponse(BaseModel):
    id: str
    entity_type: str
    entity_id: str
    reason: str
    status: str
    created_at: datetime.datetime

    class Config:
        from_attributes = True

# Helper: Simulate Walk-in Crowd Density
def get_simulated_walkin_ratio(slot_time: datetime.time) -> float:
    # Peak hours: 9-11 AM and 4-6 PM
    hour = slot_time.hour
    if 9 <= hour <= 11 or 16 <= hour <= 18:
        return 0.6 + random.uniform(0.0, 0.2) # 60-80% capacity taken by walk-ins
    elif 13 <= hour <= 15: # Lunch lull
        return 0.2 + random.uniform(0.0, 0.1)
    else:
        return 0.4 + random.uniform(0.0, 0.1)

# Helper: Generate slots for a day
def generate_daily_slots(date: datetime.date, shop: Shop, db: Session) -> List[dict]:
    slots = []
    start_time = datetime.datetime.combine(date, datetime.time(9, 0))
    end_time = datetime.datetime.combine(date, datetime.time(18, 0))
    
    current_time = start_time
    slot_duration = datetime.timedelta(minutes=30)
    max_slot_capacity = shop.max_capacity_per_hour // 2
    
    while current_time < end_time:
        slot_end = current_time + slot_duration
        
        # Calculate existing bookings for this slot
        existing_bookings = db.query(Booking).filter(
            Booking.shop_id == shop.id,
            Booking.slot_start == current_time,
            Booking.status != 'cancelled'
        ).count()
        
        walkin_ratio = get_simulated_walkin_ratio(current_time.time())
        estimated_walkins = int(max_slot_capacity * walkin_ratio)
        
        available = max_slot_capacity - estimated_walkins - existing_bookings
        available = max(0, available)
        
        service_rate = shop.max_capacity_per_hour / 60.0
        queue_length = existing_bookings + estimated_walkins
        wait_estimate = int(queue_length / service_rate) if service_rate > 0 else 0
        
        slots.append({
            "slot_start": current_time,
            "slot_end": slot_end,
            "available_capacity": available,
            "wait_time_estimate": wait_estimate
        })
        current_time += slot_duration
        
    return slots

@app.get("/shops", response_model=List[ShopResponse])
def get_shops(db: Session = Depends(get_db)):
    return db.query(Shop).all()

@app.get("/slots", response_model=List[SlotResponse])
def get_slots(shop_id: str, date: datetime.date, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.id == shop_id).first()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
    
    return generate_daily_slots(date, shop, db)

@app.post("/book", response_model=BookResponse)
def book_slot(request: BookRequest, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.id == request.shop_id).first()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
        
    slots = generate_daily_slots(request.booking_date, shop, db)
    
    # Try to find the preferred slot, or the next available slot
    allocated_slot = None
    for s in slots:
        if s["slot_start"] >= request.preferred_slot_start and s["available_capacity"] > 0:
            allocated_slot = s
            break
            
    if not allocated_slot:
        raise HTTPException(status_code=400, detail="No available slots remaining for this date")
        
    booking = Booking(
        id=str(random.randint(10000, 99999)), # For demo purpose so it is small and readable
        user_id=request.user_id,
        shop_id=shop.id,
        booking_date=request.booking_date,
        slot_start=allocated_slot["slot_start"],
        slot_end=allocated_slot["slot_end"],
        status="booked",
        wait_time_estimate=allocated_slot["wait_time_estimate"]
    )
    db.add(booking)
    
    # Notifications and Audit Logs (Phase 1)
    time_str = allocated_slot["slot_start"].strftime("%I:%M %p")
    db.add(Notification(
        user_id=request.user_id, 
        title="Booking Confirmed 📱", 
        message=f"Your slot for {time_str} is confirmed. Wait estimate: {allocated_slot['wait_time_estimate']} mins."
    ))
    
    db.add(AuditLog(
        action="BOOKING_CREATED", 
        actor_id=request.user_id, 
        target_id=booking.id, 
        details=f"Booked slot at {time_str}"
    ))
    
    # Fraud Check: User booking too frequently? (Phase 4)
    recent = db.query(Booking).filter(Booking.user_id == request.user_id).count()
    if recent >= 5:
        db.add(FraudFlag(
            entity_type="USER", 
            entity_id=request.user_id, 
            reason="High booking frequency (>5 bookings)"
        ))
    
    db.commit()
    db.refresh(booking)
    
    return BookResponse(
        booking_id=booking.id,
        allocated_slot_start=booking.slot_start,
        allocated_slot_end=booking.slot_end,
        wait_time_estimate=booking.wait_time_estimate,
        status=booking.status
    )

@app.get("/wait-estimate")
def get_live_wait_estimate(shop_id: str, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.id == shop_id).first()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
        
    now = datetime.datetime.now()
    slot_minute = 0 if now.minute < 30 else 30
    current_slot_start = now.replace(minute=slot_minute, second=0, microsecond=0)
    
    slots = generate_daily_slots(now.date(), shop, db)
    for s in slots:
        if s["slot_start"] == current_slot_start:
            return {"shop_id": shop.id, "current_wait_estimate": s["wait_time_estimate"]}
            
    return {"shop_id": shop.id, "current_wait_estimate": 0}

@app.get("/forecast", response_model=List[ForecastResponse])
def get_forecast(shop_id: str, db: Session = Depends(get_db)):
    shop = db.query(Shop).filter(Shop.id == shop_id).first()
    if not shop:
        raise HTTPException(status_code=404, detail="Shop not found")
        
    return db.query(Prediction).filter(Prediction.shop_id == shop_id).order_by(Prediction.target_date).all()

# New Endpoints for Extensions

@app.get("/notifications", response_model=List[NotificationResponse])
def get_notifications(user_id: str, db: Session = Depends(get_db)):
    return db.query(Notification).filter(Notification.user_id == user_id).order_by(Notification.created_at.desc()).all()

@app.get("/audit-logs", response_model=List[AuditLogResponse])
def get_audit_logs(db: Session = Depends(get_db)):
    return db.query(AuditLog).order_by(AuditLog.created_at.desc()).limit(100).all()

@app.get("/fraud-flags", response_model=List[FraudFlagResponse])
def get_fraud_flags(db: Session = Depends(get_db)):
    return db.query(FraudFlag).order_by(FraudFlag.created_at.desc()).all()

@app.get("/analytics/shops")
def get_shop_analytics(db: Session = Depends(get_db)):
    shops = db.query(Shop).all()
    results = []
    for s in shops:
        bookings = db.query(Booking).filter(Booking.shop_id == s.id).all()
        total_bookings = len(bookings)
        avg_wait = sum(b.wait_time_estimate or 0 for b in bookings) / total_bookings if total_bookings > 0 else 0
        fulfilled = sum(1 for b in bookings if b.status == "fulfilled")
        fulfillment_rate = (fulfilled / total_bookings * 100) if total_bookings > 0 else 0
        
        results.append({
            "id": s.id,
            "name": s.name,
            "total_bookings": total_bookings,
            "avg_wait_time": round(avg_wait, 1),
            "fulfillment_rate": round(fulfillment_rate, 1)
        })
    return results

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
