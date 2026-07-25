"use client";

import { useState, useEffect } from "react";
import axios from "axios";
import { format } from "date-fns";
import { ComposedChart, Area, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Bar, BarChart } from 'recharts';
import { Store, TrendingUp, AlertTriangle, Download, BarChart2 } from "lucide-react";

const API_BASE = "http://localhost:8000";

export default function AdminDashboardPage() {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [shopCode, setShopCode] = useState("");
  const [shops, setShops] = useState<any[]>([]);
  const [selectedShop, setSelectedShop] = useState<any>(null);
  const [forecast, setForecast] = useState<any[]>([]);
  const [fraudFlags, setFraudFlags] = useState<any[]>([]);
  const [analytics, setAnalytics] = useState<any[]>([]);
  
  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (shopCode === "admin123" && shops.length > 0) {
      setIsLoggedIn(true);
      setSelectedShop(shops[0]);
    } else {
      alert("Invalid code. Use admin123");
    }
  };

  useEffect(() => {
    axios.get(`${API_BASE}/shops`).then(res => setShops(res.data)).catch(console.error);
    axios.get(`${API_BASE}/fraud-flags`).then(res => setFraudFlags(res.data)).catch(console.error);
    axios.get(`${API_BASE}/analytics/shops`).then(res => setAnalytics(res.data)).catch(console.error);
  }, []);

  useEffect(() => {
    if (selectedShop) {
      axios.get(`${API_BASE}/forecast?shop_id=${selectedShop.id}`)
        .then(res => {
          // Format for Recharts ComposedChart
          const grouped: any = {};
          res.data.forEach((item: any) => {
            if (!grouped[item.target_date]) {
              grouped[item.target_date] = { date: item.target_date };
            }
            if (item.commodity === 'rice') {
               grouped[item.target_date].rice = Math.round(item.predicted_demand_kg);
               grouped[item.target_date].riceRange = [Math.round(item.lower_bound || 0), Math.round(item.upper_bound || 0)];
            }
          });
          setForecast(Object.values(grouped));
        })
        .catch(console.error);
    }
  }, [selectedShop]);

  const handleExportCSV = () => {
    if (analytics.length === 0) return;
    const header = "Shop,Total Bookings,Avg Wait Time,Fulfillment Rate\n";
    const rows = analytics.map(a => `"${a.name}",${a.total_bookings},${a.avg_wait_time},${a.fulfillment_rate}%`).join("\n");
    const csvContent = "data:text/csv;charset=utf-8," + header + rows;
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "shop_analytics_report.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isLoggedIn) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-900 p-4">
        <form onSubmit={handleLogin} className="bg-white p-8 rounded-xl shadow-lg max-w-sm w-full">
          <h2 className="text-2xl font-bold mb-6 text-gray-800 text-center">Admin Login</h2>
          <input
            type="password"
            value={shopCode}
            onChange={(e) => setShopCode(e.target.value)}
            placeholder="Enter Code (admin123)"
            className="w-full border p-3 rounded-lg mb-4 text-black"
          />
          <button type="submit" className="w-full bg-blue-600 text-white p-3 rounded-lg font-semibold hover:bg-blue-700">Login</button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 text-gray-800 pb-12">
      <header className="bg-blue-900 text-white p-4 shadow-md flex justify-between items-center">
        <h1 className="text-xl font-bold flex items-center gap-2"><Store /> FPS Admin Portal</h1>
        <select 
          className="bg-blue-800 border-none p-2 rounded text-sm text-white outline-none"
          value={selectedShop?.id || ""}
          onChange={(e) => setSelectedShop(shops.find(s => s.id === e.target.value))}
        >
          {shops.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </header>

      <main className="p-4 max-w-6xl mx-auto space-y-6 mt-4">
        
        {/* Demand Forecasting with Confidence Intervals */}
        <section className="bg-white p-5 rounded-xl shadow">
          <h2 className="text-lg font-semibold flex items-center gap-2 mb-6">
            <TrendingUp className="text-blue-600" /> Ensemble Forecast (Rice) with 95% Confidence Bounds
          </h2>
          <div className="h-80 w-full">
            {forecast.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={forecast} margin={{ top: 5, right: 20, bottom: 5, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="date" tick={{fontSize: 12}} tickFormatter={(val) => format(new Date(val), "MMM dd")} />
                  <YAxis tick={{fontSize: 12}} label={{ value: 'Demand (kg)', angle: -90, position: 'insideLeft' }} />
                  <Tooltip labelFormatter={(val) => format(new Date(val), "MMM dd, yyyy")} />
                  <Legend />
                  <Area type="monotone" dataKey="riceRange" fill="#bfdbfe" stroke="none" name="Confidence Interval" />
                  <Line type="monotone" dataKey="rice" stroke="#2563eb" strokeWidth={3} dot={false} name="Predicted Rice Demand (kg)" />
                </ComposedChart>
              </ResponsiveContainer>
            ) : <div className="flex items-center justify-center h-full text-gray-500">Loading forecast...</div>}
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Integrity Review Queue */}
          <section className="bg-white p-5 rounded-xl shadow">
            <h2 className="text-lg font-semibold flex items-center gap-2 mb-4 text-orange-600">
              <AlertTriangle /> Integrity Review Queue
            </h2>
            <div className="max-h-64 overflow-y-auto pr-2">
              {fraudFlags.length === 0 ? <p className="text-gray-500">No anomalies detected.</p> : 
                fraudFlags.map(f => (
                  <div key={f.id} className="border-l-4 border-orange-500 bg-orange-50 p-3 mb-2 rounded shadow-sm">
                    <p className="font-bold text-sm text-gray-800">{f.entity_type} FLAG</p>
                    <p className="text-sm text-gray-700 mt-1">{f.reason}</p>
                    <p className="text-xs text-gray-500 mt-1">{format(new Date(f.created_at), "MMM dd, hh:mm a")}</p>
                  </div>
                ))
              }
            </div>
          </section>

          {/* Shop Analytics */}
          <section className="bg-white p-5 rounded-xl shadow">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-lg font-semibold flex items-center gap-2 text-indigo-600">
                <BarChart2 /> Shop Analytics
              </h2>
              <button onClick={handleExportCSV} className="text-sm bg-indigo-100 text-indigo-700 hover:bg-indigo-200 py-1 px-3 rounded flex items-center gap-1">
                <Download className="w-4 h-4" /> Export CSV
              </button>
            </div>
            
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics} margin={{ top: 5, right: 20, bottom: 5, left: -20 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="name" tick={{fontSize: 10}} />
                  <YAxis tick={{fontSize: 10}} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="total_bookings" fill="#818cf8" name="Total Bookings" />
                  <Bar dataKey="avg_wait_time" fill="#34d399" name="Avg Wait (mins)" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

      </main>
    </div>
  );
}
