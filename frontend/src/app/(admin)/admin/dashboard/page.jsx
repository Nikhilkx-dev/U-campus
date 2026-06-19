'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { IndianRupee, ShoppingBag, Users, Store, TrendingDown, ArrowUpRight, Banknote, CreditCard } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';
import { api } from '../../../../lib/api';
import StatsCard from '../../../../components/admin/StatsCard';
import Spinner from '../../../../components/ui/Spinner';
import { useSocket } from '../../../../hooks/useSocket';

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const { on, off } = useSocket();

  const fetchStats = useCallback(async () => {
    try {
      const response = await api.analytics.admin();
      setStats(response.data || response);
    } catch (err) {
      console.error('Failed to fetch admin stats:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStats();
    const interval = setInterval(fetchStats, 30000);
    return () => clearInterval(interval);
  }, [fetchStats]);

  // Re-fetch analytics instantly when vendor confirms cash
  useEffect(() => {
    const refresh = () => fetchStats();
    on('payment:received', refresh);
    on('revenue:updated',  refresh);
    on('dashboard:refresh', refresh);
    return () => {
      off('payment:received', refresh);
      off('revenue:updated',  refresh);
      off('dashboard:refresh', refresh);
    };
  }, [on, off, fetchStats]);

  // Calculate trends dynamically from the time-series data
  const trends = useMemo(() => {
    if (!stats?.dailyRevenue || stats.dailyRevenue.length < 2) return null;
    
    const len = stats.dailyRevenue.length;
    const todayRev = stats.dailyRevenue[len - 1].revenue;
    const yestRev = stats.dailyRevenue[len - 2].revenue;
    const revDiff = yestRev === 0 ? 100 : ((todayRev - yestRev) / yestRev) * 100;

    const todayOrd = stats.dailyOrders[len - 1].orders;
    const yestOrd = stats.dailyOrders[len - 2].orders;
    const ordDiff = yestOrd === 0 ? 100 : ((todayOrd - yestOrd) / yestOrd) * 100;

    return {
      revenue: { value: Math.abs(Math.round(revDiff)), isPositive: revDiff >= 0, label: 'vs yesterday' },
      orders: { value: Math.abs(Math.round(ordDiff)), isPositive: ordDiff >= 0, label: 'vs yesterday' }
    };
  }, [stats]);

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner size="lg" /></div>;
  if (!stats) return <div className="p-8 text-rose-500 font-medium">Failed to load analytics data.</div>;

  return (
    <div className="space-y-8 animate-fade-in pb-12 max-w-7xl mx-auto">
      <div className="flex justify-between items-end">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Platform Analytics</h1>
          <p className="text-gray-500 font-medium mt-1">Real-time overview of UCampus performance</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5 gap-6">
        <StatsCard 
          title="Total Revenue" 
          value={`₹${stats.summary?.totalRevenue?.toLocaleString() || 0}`} 
          icon={IndianRupee} 
          trend={trends?.revenue}
        />
        <StatsCard 
          title="Total Orders" 
          value={stats.summary?.totalOrders?.toLocaleString() || 0} 
          icon={ShoppingBag} 
          trend={trends?.orders}
        />
        <StatsCard 
          title="Total Vendors" 
          value={stats.summary?.totalVendors || 0} 
          icon={Store} 
          trend={{ value: 100, isPositive: true, label: 'online' }}
        />
        <StatsCard 
          title="Total Students" 
          value={stats.summary?.totalStudents || 0} 
          icon={Users} 
          trend={{ value: 5, isPositive: true, label: 'new this week' }}
        />
        <StatsCard 
          title="Cancellation Rate" 
          value={`${(stats.summary?.cancellationRate || 0).toFixed(1)}%`} 
          icon={TrendingDown} 
          trend={{ value: 1, isPositive: false, label: 'from avg' }}
        />
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Revenue Chart (Premium AreaChart) */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Revenue Flow</h2>
            <span className="px-3 py-1 bg-orange-50 text-[#E03C31] text-xs font-bold uppercase rounded-full">Daily</span>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={stats.dailyRevenue || []}>
                <defs>
                  <linearGradient id="colorRev" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#E03C31" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#E03C31" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(val) => new Date(val).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(val) => `₹${val}`}
                  dx={-10}
                />
                <Tooltip 
                  formatter={(value) => [`₹${value.toLocaleString()}`, 'Revenue']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 'bold', color: '#111827' }}
                />
                <Area 
                  type="monotone" 
                  dataKey="revenue" 
                  stroke="#E03C31" 
                  strokeWidth={3}
                  fillOpacity={1} 
                  fill="url(#colorRev)"
                  activeDot={{ r: 6, strokeWidth: 0, fill: '#E03C31' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Orders Chart */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-xl font-bold text-gray-900">Order Volume</h2>
            <span className="px-3 py-1 bg-gray-100 text-gray-700 text-xs font-bold uppercase rounded-full">Daily</span>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stats.dailyOrders || []} barSize={32}>
                <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                <XAxis 
                  dataKey="date" 
                  tickFormatter={(val) => new Date(val).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false}
                  axisLine={false}
                  dy={10}
                />
                <YAxis 
                  stroke="#94a3b8" 
                  fontSize={12} 
                  tickLine={false}
                  axisLine={false}
                  dx={-10}
                />
                <Tooltip 
                  formatter={(value) => [value, 'Orders']}
                  labelFormatter={(label) => new Date(label).toLocaleDateString()}
                  cursor={{ fill: '#f8fafc' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 'bold', color: '#111827' }}
                />
                <Bar 
                  dataKey="orders" 
                  fill="#1f2937" 
                  radius={[6, 6, 0, 0]} 
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Breakdowns Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* Top Items List */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Top Selling Items</h2>
            <button className="text-[#E03C31] text-sm font-semibold flex items-center hover:text-red-700 transition-colors">
              View All <ArrowUpRight size={16} className="ml-1" />
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {stats.topSellingItems?.slice(0, 5).map((item, idx) => (
              <div key={idx} className="py-4 flex justify-between items-center group hover:bg-gray-50 -mx-6 px-6 transition-colors cursor-pointer">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center text-sm font-extrabold
                    ${idx === 0 ? 'bg-amber-100 text-amber-700' : idx === 1 ? 'bg-gray-200 text-gray-700' : idx === 2 ? 'bg-orange-100 text-orange-800' : 'bg-gray-50 text-gray-500'}
                  `}>
                    #{idx + 1}
                  </div>
                  <div>
                    <span className="font-bold text-gray-900 block group-hover:text-[#E03C31] transition-colors">{item.itemName}</span>
                    <span className="text-xs font-medium text-gray-500 block mt-0.5">{item.outletName}</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-gray-900 block">₹{item.totalRevenue.toLocaleString()}</span>
                  <span className="text-xs font-medium text-gray-500 block mt-0.5">{item.totalSold} sold</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top Vendors List */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Vendor Leaderboard</h2>
            <button className="text-[#E03C31] text-sm font-semibold flex items-center hover:text-red-700 transition-colors">
              View All <ArrowUpRight size={16} className="ml-1" />
            </button>
          </div>
          <div className="divide-y divide-gray-100">
            {stats.revenueByOutlet?.slice(0, 5).map((vendor, idx) => (
              <div key={idx} className="py-4 flex justify-between items-center group hover:bg-gray-50 -mx-6 px-6 transition-colors cursor-pointer">
                <div className="flex items-center gap-4">
                  <div className="w-10 h-10 rounded-xl bg-orange-50 text-[#E03C31] flex items-center justify-center shadow-inner">
                    <Store size={20} strokeWidth={2.5} />
                  </div>
                  <div>
                    <span className="font-bold text-gray-900 block group-hover:text-[#E03C31] transition-colors">{vendor.outletName}</span>
                    <span className="text-xs font-medium text-gray-500 block mt-0.5">{vendor.orders} orders</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-sm font-bold text-gray-900 block">₹{vendor.revenue.toLocaleString()}</span>
                  <span className="text-xs font-medium text-gray-500 block mt-0.5">{vendor.itemsSold} items</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Payment Method Breakdown */}
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900">Payment Breakdown</h2>
            <span className="px-3 py-1 bg-blue-50 text-blue-600 text-xs font-bold uppercase rounded-full">Revenue Split</span>
          </div>
          <div className="space-y-4">
            {/* Online / Razorpay */}
            <div className="flex items-center justify-between p-4 bg-emerald-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
                  <CreditCard size={20} className="text-emerald-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">Online Payments</p>
                  <p className="text-xs text-gray-500">Razorpay / UPI / QR</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-emerald-700">₹{(stats.summary?.onlineRevenue ?? 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500">
                  {stats.summary?.totalOrders > 0
                    ? Math.round(((stats.summary.totalOrders - (stats.summary.cashOrders ?? 0)) / stats.summary.totalOrders) * 100)
                    : 0}% of orders
                </p>
              </div>
            </div>
            {/* Counter cash */}
            <div className="flex items-center justify-between p-4 bg-amber-50 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 flex items-center justify-center">
                  <Banknote size={20} className="text-amber-600" />
                </div>
                <div>
                  <p className="font-bold text-gray-900 text-sm">Cash at Counter</p>
                  <p className="text-xs text-gray-500">{stats.summary?.cashOrders ?? 0} orders confirmed</p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-extrabold text-amber-700">₹{(stats.summary?.cashRevenue ?? 0).toLocaleString()}</p>
                <p className="text-xs text-gray-500">
                  {stats.summary?.totalOrders > 0
                    ? Math.round(((stats.summary.cashOrders ?? 0) / stats.summary.totalOrders) * 100)
                    : 0}% of orders
                </p>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}