"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { format } from "date-fns";
import { Clock, MapPin, Package, Calendar, Bell, Globe, Eye } from "lucide-react";
import { useGlobal } from "../context";

const API_BASE = "http://localhost:8000";

export default function DashboardPage() {
  const { language, setLanguage, lowLiteracyMode, setLowLiteracyMode, t } = useGlobal();
  const [shops, setShops] = useState<any[]>([]);
  const [selectedShop, setSelectedShop] = useState<string | null>(null);
  const [slots, setSlots] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [waitEstimate, setWaitEstimate] = useState<number | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  
  const entitlements = [
    { commodity: "Rice", allocated: 20, drawn: 5 },
    { commodity: "Wheat", allocated: 10, drawn: 0 },
    { commodity: "Sugar", allocated: 2, drawn: 2 },
  ];

  useEffect(() => {
    axios.get(`${API_BASE}/shops`).then((res) => {
      setShops(res.data);
      if (res.data.length > 0) setSelectedShop(res.data[0].id);
    }).catch(console.error);

    // Fetch notifications
    axios.get(`${API_BASE}/notifications?user_id=demo-user-id`)
      .then(res => setNotifications(res.data))
      .catch(console.error);
      
    // Offline sync check
    const syncOffline = () => {
      if (navigator.onLine) {
        const queue = JSON.parse(localStorage.getItem("offline_bookings") || "[]");
        if (queue.length > 0) {
          queue.forEach((payload: any) => {
            axios.post(`${API_BASE}/book`, payload).then(() => {
              alert("Offline booking synced!");
            });
          });
          localStorage.setItem("offline_bookings", "[]");
        }
      }
    };
    window.addEventListener("online", syncOffline);
    return () => window.removeEventListener("online", syncOffline);
  }, []);

  useEffect(() => {
    if (selectedShop && selectedDate) {
      axios.get(`${API_BASE}/slots?shop_id=${selectedShop}&date=${selectedDate}`)
        .then(res => setSlots(res.data))
        .catch(console.error);
        
      if (selectedDate === format(new Date(), "yyyy-MM-dd")) {
        axios.get(`${API_BASE}/wait-estimate?shop_id=${selectedShop}`)
          .then(res => setWaitEstimate(res.data.current_wait_estimate))
          .catch(console.error);
      } else {
        setWaitEstimate(null);
      }
    }
  }, [selectedShop, selectedDate]);

  const handleBookSlot = (slotStart: string) => {
    const payload = {
      user_id: "demo-user-id",
      shop_id: selectedShop,
      booking_date: selectedDate,
      preferred_slot_start: slotStart
    };

    if (!navigator.onLine) {
       const queue = JSON.parse(localStorage.getItem("offline_bookings") || "[]");
       queue.push(payload);
       localStorage.setItem("offline_bookings", JSON.stringify(queue));
       alert(t("offline_mode"));
       return;
    }

    axios.post(`${API_BASE}/book`, payload).then(res => {
      alert(`Booking Confirmed!\nWait Estimate: ${res.data.wait_time_estimate} mins`);
      setSelectedDate(selectedDate); // Trigger refresh
      // refresh notifications
      axios.get(`${API_BASE}/notifications?user_id=demo-user-id`).then(r => setNotifications(r.data));
    }).catch(err => {
      alert("Failed to book slot.");
    });
  };

  return (
    <div className={`min-h-screen bg-gray-50 text-gray-800 pb-20 ${lowLiteracyMode ? 'text-xl' : 'text-base'}`}>
      <header className="bg-green-600 text-white p-4 sticky top-0 z-10 shadow-md flex justify-between items-center">
        <h1 className="font-bold">{t("dashboard")}</h1>
        <div className="flex items-center gap-4">
          <button onClick={() => setLanguage(language === "en" ? "ta" : "en")} className="flex items-center gap-1">
            <Globe className="w-5 h-5" /> {language.toUpperCase()}
          </button>
          <button onClick={() => setLowLiteracyMode(!lowLiteracyMode)} title="Toggle Low Literacy Mode">
            <Eye className="w-5 h-5" />
          </button>
          <div className="relative">
            <button onClick={() => setShowNotifications(!showNotifications)}>
              <Bell className="w-5 h-5" />
              {notifications.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-xs rounded-full w-4 h-4 flex items-center justify-center">
                  {notifications.length}
                </span>
              )}
            </button>
            {showNotifications && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-lg shadow-xl border p-2 text-black max-h-64 overflow-y-auto">
                <h3 className="font-bold text-sm border-b pb-2 mb-2">{t("notifications")}</h3>
                {notifications.length === 0 ? <p className="text-sm text-gray-500">No new alerts</p> : 
                  notifications.map(n => (
                    <div key={n.id} className="mb-2 border-b pb-2">
                      <p className="font-semibold text-sm">{n.title}</p>
                      <p className="text-xs text-gray-600">{n.message}</p>
                    </div>
                  ))
                }
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="p-4 max-w-4xl mx-auto space-y-6">
        <section className="bg-white rounded-xl shadow p-5">
          <h2 className="font-semibold flex items-center gap-2 mb-4">
            <Package className="text-green-600 w-6 h-6" /> {t("entitlements")}
          </h2>
          <div className="grid grid-cols-3 gap-4">
            {entitlements.map(e => (
              <div key={e.commodity} className="border rounded-lg p-3 text-center bg-green-50">
                <p className="font-medium text-gray-700">{e.commodity}</p>
                <p className="text-2xl font-bold text-green-700">{e.allocated - e.drawn}<span className="text-sm font-normal">kg</span></p>
                <p className="text-xs text-gray-500 mt-1">{t("remaining")}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="bg-white rounded-xl shadow p-5">
          <h2 className="font-semibold flex items-center gap-2 mb-4">
            <MapPin className="text-blue-600 w-6 h-6" /> {t("select_shop")}
          </h2>
          <select 
            className={`w-full p-3 border rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-blue-500 mb-4 ${lowLiteracyMode ? 'p-4 text-lg' : ''}`}
            value={selectedShop || ""}
            onChange={(e) => setSelectedShop(e.target.value)}
          >
            {shops.map(shop => (
              <option key={shop.id} value={shop.id}>{shop.name} ({shop.location})</option>
            ))}
          </select>

          {waitEstimate !== null && (
            <div className="bg-orange-100 text-orange-800 p-4 rounded-lg flex items-center gap-3">
              <Clock className="w-8 h-8" />
              <div>
                <p className="font-medium">{t("wait_time")}</p>
                <p className="text-xl font-bold">{waitEstimate} mins</p>
              </div>
            </div>
          )}
        </section>

        <section className="bg-white rounded-xl shadow p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-semibold flex items-center gap-2">
              <Calendar className="text-purple-600 w-6 h-6" /> {t("book_slot")}
            </h2>
            <input 
              type="date" 
              value={selectedDate}
              min={format(new Date(), "yyyy-MM-dd")}
              onChange={e => setSelectedDate(e.target.value)}
              className="border p-2 rounded-lg bg-gray-50 outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>
          
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {slots.length === 0 ? (
              <p className="col-span-full text-gray-500 text-center py-4">{t("no_slots")}</p>
            ) : (
              slots.map((slot, idx) => {
                const timeStr = format(new Date(slot.slot_start), "hh:mm a");
                const isFull = slot.available_capacity === 0;
                return (
                  <button
                    key={idx}
                    disabled={isFull}
                    onClick={() => handleBookSlot(slot.slot_start)}
                    className={`p-3 rounded-lg border text-center transition-all ${isFull ? 'bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed' : 'bg-white hover:bg-purple-50 border-purple-200 hover:border-purple-500 text-purple-900'} ${lowLiteracyMode ? 'p-5 text-lg font-bold' : ''}`}
                  >
                    <p>{timeStr}</p>
                    <p className={`text-xs mt-1 ${lowLiteracyMode ? 'text-sm' : ''}`}>{isFull ? t("full") : `${slot.available_capacity} ${t("left")}`}</p>
                  </button>
                )
              })
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
