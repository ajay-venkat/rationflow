-- Supabase Schema for RationFlow

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Table: Shops
CREATE TABLE shops (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    location VARCHAR(255) NOT NULL,
    max_capacity_per_hour INT NOT NULL,
    lat DECIMAL(10, 8),
    lng DECIMAL(11, 8),
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: Users (Extends Supabase Auth if using it, or acts as standalone for mock)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID REFERENCES auth.users(id), -- Nullable if we fully mock
    phone_number VARCHAR(15) UNIQUE NOT NULL,
    ration_card_number VARCHAR(20) UNIQUE,
    role VARCHAR(20) DEFAULT 'customer', -- 'customer', 'shop_owner', 'admin'
    shop_id UUID REFERENCES shops(id), -- Designated shop
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: Inventory
CREATE TABLE inventory (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
    commodity VARCHAR(50) NOT NULL, -- e.g., 'rice', 'wheat', 'sugar', 'kerosene'
    current_stock_kg FLOAT NOT NULL DEFAULT 0,
    last_updated TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(shop_id, commodity)
);

-- Table: Entitlements (Monthly balance for a user)
CREATE TABLE entitlements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    month_year DATE NOT NULL, -- e.g., '2023-10-01'
    commodity VARCHAR(50) NOT NULL,
    allocated_kg FLOAT NOT NULL,
    drawn_kg FLOAT DEFAULT 0,
    UNIQUE(user_id, month_year, commodity)
);

-- Table: Bookings
CREATE TABLE bookings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
    booking_date DATE NOT NULL,
    slot_start TIMESTAMPTZ NOT NULL,
    slot_end TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) DEFAULT 'booked', -- 'booked', 'fulfilled', 'no-show', 'cancelled'
    wait_time_estimate INT, -- estimated wait time in minutes
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Table: Predictions (ML Forecasts)
CREATE TABLE predictions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    shop_id UUID REFERENCES shops(id) ON DELETE CASCADE,
    commodity VARCHAR(50) NOT NULL,
    predicted_demand_kg FLOAT NOT NULL,
    target_date DATE NOT NULL,
    confidence_score FLOAT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(shop_id, commodity, target_date)
);
