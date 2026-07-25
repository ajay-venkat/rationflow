"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

type Language = "en" | "ta";

interface GlobalContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  lowLiteracyMode: boolean;
  setLowLiteracyMode: (mode: boolean) => void;
  t: (key: string) => string;
}

const translations = {
  en: {
    dashboard: "Dashboard",
    entitlements: "My Entitlements (This Month)",
    remaining: "Remaining",
    select_shop: "Select Ration Shop",
    wait_time: "Live Queue Estimate",
    book_slot: "Book a Slot",
    full: "Full",
    left: "left",
    no_slots: "No slots available for this date.",
    notifications: "Notifications",
    offline_mode: "You are offline. Bookings will be queued.",
  },
  ta: {
    dashboard: "முகப்பு",
    entitlements: "என் உரிமைகள் (இந்த மாதம்)",
    remaining: "மீதம்",
    select_shop: "ரேஷன் கடையை தேர்ந்தெடுக்கவும்",
    wait_time: "நேரடி வரிசை மதிப்பீடு",
    book_slot: "நேரத்தை முன்பதிவு செய்",
    full: "முழுவதும்",
    left: "மீதம்",
    no_slots: "இந்த தேதியில் இடங்கள் இல்லை.",
    notifications: "அறிவிப்புகள்",
    offline_mode: "நீங்கள் ஆஃப்லைனில் உள்ளீர்கள். முன்பதிவுகள் வரிசையில் வைக்கப்படும்.",
  }
};

const GlobalContext = createContext<GlobalContextType | undefined>(undefined);

export function GlobalProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  const [lowLiteracyMode, setLowLiteracyMode] = useState(false);

  // Quick translation helper
  const t = (key: string): string => {
    return (translations[language] as any)[key] || key;
  };

  return (
    <GlobalContext.Provider value={{ language, setLanguage, lowLiteracyMode, setLowLiteracyMode, t }}>
      {children}
    </GlobalContext.Provider>
  );
}

export function useGlobal() {
  const context = useContext(GlobalContext);
  if (!context) throw new Error("useGlobal must be used within GlobalProvider");
  return context;
}
