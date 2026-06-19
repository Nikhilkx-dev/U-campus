'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { api } from '../../../../lib/api';
import { useAuth } from '../../../../lib/AuthContext';
import { useSocket } from '../../../../hooks/useSocket';
import Button from '../../../../components/ui/Button';
import Input from '../../../../components/ui/Input';
import Spinner from '../../../../components/ui/Spinner';
import Badge from '../../../../components/ui/Badge';
import { Wifi, WifiOff, Banknote, CreditCard, Bell, CheckCircle, X, TrendingUp, ShoppingBag, IndianRupee, Clock, BarChart3 } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';

const CHART_COLORS = ['#10b981','#f59e0b','#6366f1','#ef4444','#8b5cf6'];

// ── Toast notification (inline, no extra dep) ────────────────────────────────
function Toast({ message, type = 'success', onClose }) {
  useEffect(() => { const t = setTimeout(onClose, 3500); return () => clearTimeout(t); }, [onClose]);
  return (
    <div className={`fixed bottom-6 right-6 z-[300] flex items-center gap-3 px-5 py-3.5 rounded-2xl shadow-2xl text-white font-bold text-sm animate-fade-in ${
      type === 'success' ? 'bg-emerald-600' : 'bg-red-600'
    }`}>
      {type === 'success' ? <CheckCircle size={18} /> : <X size={18} />}
      {message}
    </div>
  );
}

// Payment badge helper
const getPaymentBadge = (method, status) => {
  if (method === 'PAY_AT_COUNTER') return { label: '✅ Paid', style: 'bg-emerald-100 text-emerald-800 border border-emerald-200' };
  if (status === 'SUCCESS' || status === 'PAID') return { label: '💳 Paid', style: 'bg-emerald-100 text-emerald-800 border border-emerald-200' };
  if (status === 'PENDING') return { label: '⏳ Payment Pending', style: 'bg-orange-100 text-orange-800 border border-orange-200' };
  return { label: method || status, style: 'bg-gray-100 text-gray-700 border border-gray-200' };
};

export default function VendorDashboard() {
  const { user, loading: authLoading } = useAuth();
  const { isConnected, on, off } = useSocket();
  const [activeTab, setActiveTab] = useState('overview');
  
  const [menu, setMenu] = useState([]);
  const [orders, setOrders] = useState([]);
  const [isStoreOpen, setIsStoreOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(false);
  const [newOrderAlert, setNewOrderAlert] = useState(false);
  const [cashConfirm, setCashConfirm] = useState(null); // orderId being confirmed
  const [cashLoading, setCashLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [showAddForm, setShowAddForm] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [newItem, setNewItem] = useState({
    name: '', price: '', description: '', emoji: '🍲', type: 'veg', isUnlimited: true, stock: 0
  });

  const fetchAnalytics = useCallback(async () => {
    if (!user?.outletId) return;
    setAnalyticsLoading(true);
    try {
      const res = await api.analytics.vendor(user.outletId);
      setAnalytics(res.data || res);
    } catch (err) { console.error('Analytics fetch failed:', err); }
    finally { setAnalyticsLoading(false); }
  }, [user]);

  const fetchData = useCallback(async () => {
    try {
      const [menuRes, vendorRes, ordersRes] = await Promise.all([
        api.vendors.getMenu(user.outletId),
        api.vendors.getOne(user.outletId),
        api.orders.getVendorOrders(user.outletId)
      ]);
      
      setMenu(menuRes.items || menuRes.data?.items || []);
      if (vendorRes.vendor) setIsStoreOpen(vendorRes.vendor.isOpen);
      const ordersList = ordersRes.data?.orders || ordersRes.orders || [];
      setOrders(Array.isArray(ordersList) ? ordersList : []);
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    if (user?.outletId) {
      fetchData();
      fetchAnalytics();
    } else {
      setLoading(false);
    }
  }, [user, authLoading, fetchData, fetchAnalytics]);

  // Socket.IO — real-time incoming orders
  useEffect(() => {
    if (!user?.outletId) return;

    const handleNewOrder = (order) => {
      // Check if this order has our outlet
      const hasOurOutlet = order.outletOrders?.some(oo => oo.outletId === user.outletId);
      if (!hasOurOutlet) return;
      setOrders(prev => {
        const exists = prev.find(o => o._id === order._id || o.orderId === order.orderId);
        if (exists) return prev;
        return [order, ...prev];
      });
      // Show new order alert and auto-switch to live orders tab
      setNewOrderAlert(true);
      setActiveTab('live-orders');
      setTimeout(() => setNewOrderAlert(false), 5000);
    };

    const handleOrderUpdate = (updated) => {
      setOrders(prev => prev.map(o =>
        (o._id === updated._id || o.orderId === updated.orderId)
          ? { ...o, ...updated }
          : o
      ));
    };

    const handlePaymentReceived = () => { fetchAnalytics(); };

    on('order:new', handleNewOrder);
    on('order:updated', handleOrderUpdate);
    on('payment:received', handlePaymentReceived);
    on('dashboard:refresh', handlePaymentReceived);

    return () => {
      off('order:new', handleNewOrder);
      off('order:updated', handleOrderUpdate);
      off('payment:received', handlePaymentReceived);
      off('dashboard:refresh', handlePaymentReceived);
    };
  }, [on, off, user, fetchAnalytics]);

  // Actions
  const handleToggleStore = async () => {
    setToggling(true);
    try {
      const res = await api.vendors.toggle(user.outletId);
      setIsStoreOpen(res.vendor.isOpen); 
    } catch (err) {
      alert(err.message || 'Failed to update store status');
    } finally {
      setToggling(false);
    }
  };

  const handleSaveItem = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...newItem, isAvailable: true, price: Number(newItem.price), stock: Number(newItem.stock) };
      
      // Clean up empty optional fields to prevent Joi validation errors
      if (!payload.category) delete payload.category;
      if (!payload.description) delete payload.description;
      if (!payload.emoji) delete payload.emoji;

      if (editingItem) {
        await api.vendors.updateMenuItem(user.outletId, editingItem._id, payload);
      } else {
        await api.vendors.addMenuItem(user.outletId, payload);
      }
      setShowAddForm(false);
      setEditingItem(null);
      setNewItem({ name: '', price: '', description: '', emoji: '🍲', type: 'veg', isUnlimited: true, stock: 0 });
      fetchData(); 
    } catch (err) {
      alert(err.message || 'Failed to save item');
    }
  };

  const handleDeleteItem = async (itemId) => {
    if(!confirm('Are you sure you want to delete this item?')) return;
    try {
      await api.vendors.deleteMenuItem(user.outletId, itemId);
      fetchData();
    } catch (err) {
      alert(err.message || 'Failed to delete item');
    }
  };

  const handleUpdateOrderStatus = async (orderId, newStatus) => {
    try {
      await api.orders.updateStatus(orderId, { status: newStatus, outletId: user.outletId });
      fetchData();
    } catch (err) {
      alert('Failed to update status');
    }
  };

  // ── Cash Received: confirm modal → API → optimistic update ────────────────
  const handleCashReceived = async () => {
    if (!cashConfirm) return;
    setCashLoading(true);
    try {
      await api.orders.cashReceived(cashConfirm);
      // Optimistically update local state
      setOrders(prev => prev.map(o =>
        o.orderId === cashConfirm ? { ...o, paymentStatus: 'PAID' } : o
      ));
      setToast({ message: '✅ Cash received! Revenue updated.', type: 'success' });
    } catch (err) {
      setToast({ message: err?.response?.data?.message || 'Failed to confirm cash', type: 'error' });
    } finally {
      setCashLoading(false);
      setCashConfirm(null);
    }
  };

  if (authLoading || loading) return <div className="p-20 flex justify-center"><Spinner size="lg" /></div>;
  if (!user || user.role !== 'vendor') return <div className="p-20 text-center text-red-500 font-bold">Unauthorized Access</div>;

  // Compute Stats
  const todayOrders = orders.filter(o => new Date(o.createdAt).toDateString() === new Date().toDateString());
  const todayRevenue = todayOrders.reduce((sum, order) => {
    const outletOrder = order.outletOrders.find(oo => oo.outletId === user.outletId);
    return sum + (outletOrder ? outletOrder.subtotal : 0);
  }, 0);
  const liveOrders = orders.filter(o => {
    const oo = o.outletOrders.find(x => x.outletId === user.outletId);
    return oo && ['Preparing', 'Ready'].includes(oo.status);
  });

  return (
    <>
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-extrabold text-gray-900">{user.outletName || 'Your Outlet'}</h1>
            <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider transition-colors ${isStoreOpen ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
              {isStoreOpen ? 'Accepting Orders' : 'Store Closed'}
            </span>
            {isConnected
              ? <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full"><Wifi size={11} /> Live</span>
              : <span className="inline-flex items-center gap-1 text-xs font-bold text-gray-400 bg-gray-100 px-2 py-1 rounded-full"><WifiOff size={11} /> Offline</span>
            }
          </div>
          <p className="text-gray-500 mt-1">Manage your menu, track inventory, and process orders.</p>
        </div>
        
        <Button 
          variant={isStoreOpen ? "danger" : "success"} 
          onClick={handleToggleStore}
          isLoading={toggling}
          className="w-full md:w-auto transform hover:scale-105 transition-transform"
        >
          {isStoreOpen ? 'Pause Orders' : 'Open Store'}
        </Button>
      </div>

      {/* New Order Alert Banner */}
      {newOrderAlert && (
        <div className="flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-2xl animate-bounce">
          <Bell size={20} className="text-emerald-600 flex-shrink-0" />
          <p className="font-bold text-emerald-800">🎉 New order just arrived! Check the Live Orders tab.</p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-4 border-b border-gray-100 overflow-x-auto">
        {[
          { id: 'overview', label: '📊 Analytics' },
          { id: 'live-orders', label: `🔴 Live Orders (${liveOrders.length})` },
          { id: 'menu', label: '📋 Menu Management' }
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`pb-3 px-4 font-bold text-sm transition-colors border-b-2 whitespace-nowrap ${activeTab === tab.id ? 'border-[#E03C31] text-[#E03C31]' : 'border-transparent text-gray-500 hover:text-gray-800'}`}
          >{tab.label}</button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="pt-2 animate-slide-in">

        {/* OVERVIEW / ANALYTICS TAB */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* KPI Cards */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {[{ label:'Total Revenue', value:`₹${analytics?.summary?.revenue??todayRevenue}`, icon:<IndianRupee size={18}/>, color:'text-emerald-600 bg-emerald-50' },
                { label:"Today's Revenue", value:`₹${todayRevenue}`, icon:<TrendingUp size={18}/>, color:'text-[#E03C31] bg-red-50' },
                { label:'Total Orders', value:analytics?.summary?.orders??todayOrders.length, icon:<ShoppingBag size={18}/>, color:'text-blue-600 bg-blue-50' },
                { label:"Today's Orders", value:todayOrders.length, icon:<ShoppingBag size={18}/>, color:'text-purple-600 bg-purple-50' },
                { label:'Cash Revenue', value:`₹${analytics?.summary?.cashRevenue??0}`, icon:<Banknote size={18}/>, color:'text-amber-600 bg-amber-50' },
                { label:'Online Revenue', value:`₹${analytics?.summary?.onlineRevenue??0}`, icon:<CreditCard size={18}/>, color:'text-indigo-600 bg-indigo-50' },
              ].map((card,i)=>(
                <div key={i} className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5">
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${card.color}`}>{card.icon}</div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{card.label}</p>
                  <p className="text-2xl font-extrabold text-gray-900 mt-1">{card.value}</p>
                </div>
              ))}
            </div>

            {/* Charts Row */}
            {analytics && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Revenue Trend */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                  <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><TrendingUp size={16} className="text-emerald-500"/> Revenue Trend</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <AreaChart data={analytics.dailyRevenue}>
                      <defs><linearGradient id="vRevGrad" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/><stop offset="95%" stopColor="#10b981" stopOpacity={0}/></linearGradient></defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                      <XAxis dataKey="date" tick={{fontSize:11}} tickFormatter={v=>v?.slice(5)}/>
                      <YAxis tick={{fontSize:11}} tickFormatter={v=>`₹${v}`}/>
                      <Tooltip formatter={v=>[`₹${v}`,'Revenue']}/>
                      <Area type="monotone" dataKey="revenue" stroke="#10b981" fill="url(#vRevGrad)" strokeWidth={2}/>
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
                {/* Order Volume */}
                <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                  <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><BarChart3 size={16} className="text-blue-500"/> Order Volume</h3>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart data={analytics.dailyOrders}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                      <XAxis dataKey="date" tick={{fontSize:11}} tickFormatter={v=>v?.slice(5)}/>
                      <YAxis tick={{fontSize:11}} allowDecimals={false}/>
                      <Tooltip/>
                      <Bar dataKey="orders" fill="#6366f1" radius={[6,6,0,0]}/>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                {/* Peak Hours */}
                {analytics.hourlyDistribution?.length > 0 && (
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><Clock size={16} className="text-amber-500"/> Peak Selling Hours</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={analytics.hourlyDistribution}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f3f4f6"/>
                        <XAxis dataKey="hour" tick={{fontSize:11}} tickFormatter={h=>`${h}:00`}/>
                        <YAxis tick={{fontSize:11}} allowDecimals={false}/>
                        <Tooltip labelFormatter={h=>`${h}:00 - ${h}:59`}/>
                        <Bar dataKey="orders" fill="#f59e0b" radius={[6,6,0,0]}/>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
                {/* Payment Pie */}
                {analytics.revenueByPayment?.length > 0 && (
                  <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                    <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2"><CreditCard size={16} className="text-indigo-500"/> Payment Breakdown</h3>
                    <ResponsiveContainer width="100%" height={220}>
                      <PieChart>
                        <Pie data={analytics.revenueByPayment} dataKey="revenue" nameKey="paymentMethod" cx="50%" cy="50%" outerRadius={80} label={({paymentMethod,percent})=>`${paymentMethod} ${(percent*100).toFixed(0)}%`}>
                          {analytics.revenueByPayment.map((_,i)=><Cell key={i} fill={CHART_COLORS[i%CHART_COLORS.length]}/>)}
                        </Pie>
                        <Tooltip formatter={v=>[`₹${v}`,'Revenue']}/>
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            )}

            {/* Top Selling Items */}
            {analytics?.topSellingItems?.length > 0 && (
              <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
                <h3 className="font-bold text-gray-900 mb-4">🏆 Top Selling Items</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase"><tr>
                      <th className="px-4 py-3">Item</th><th className="px-4 py-3">Qty Sold</th><th className="px-4 py-3">Revenue</th><th className="px-4 py-3">Avg Price</th>
                    </tr></thead>
                    <tbody className="divide-y divide-gray-50">
                      {analytics.topSellingItems.map((item,i)=>(
                        <tr key={i} className="hover:bg-gray-50/50">
                          <td className="px-4 py-3 font-bold text-gray-900">{item.itemName}</td>
                          <td className="px-4 py-3"><span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold">{item.totalSold}</span></td>
                          <td className="px-4 py-3 font-bold text-emerald-600">₹{item.totalRevenue}</td>
                          <td className="px-4 py-3 text-gray-500">₹{item.avgPrice}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Quick link to order history */}
            <div className="text-center">
              <a href="/vendors/order-history" className="inline-flex items-center gap-2 px-6 py-3 bg-gray-900 text-white font-bold rounded-xl hover:bg-gray-800 transition-colors text-sm">
                📋 View Full Order History
              </a>
            </div>
          </div>
        )}

        {/* LIVE ORDERS TAB */}
        {activeTab === 'live-orders' && (
          <div className="space-y-6">
            {liveOrders.length === 0 ? (
              <div className="bg-white p-12 text-center rounded-2xl border border-gray-100">
                <span className="text-4xl block mb-4 opacity-50">☕</span>
                <p className="text-gray-500 font-medium text-lg">No active orders right now. Time for a quick break!</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {liveOrders.map(order => {
                  const oo = order.outletOrders.find(x => x.outletId === user.outletId);
                  if (!oo) return null;
                  const pymtBadge = getPaymentBadge(order.paymentMethod, order.paymentStatus);
                  const isCounter = order.paymentMethod === 'PAY_AT_COUNTER';
                  return (
                    <div key={order._id} className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm hover:shadow-md transition-all">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <h3 className="font-bold text-gray-900">Order {order.orderId?.slice(-8)}</h3>
                          <p className="text-sm text-gray-500">{new Date(order.createdAt).toLocaleTimeString()} • {order.userName}</p>
                        </div>
                        <Badge variant={oo.status === 'Ready' ? 'success' : 'warning'}>{oo.status}</Badge>
                      </div>

                      {/* Payment badge */}
                      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold mb-4 ${pymtBadge.style}`}>
                        {isCounter ? <Banknote size={13} /> : <CreditCard size={13} />}
                        {pymtBadge.label}
                      </div>

                      <div className="bg-gray-50 rounded-lg p-4 mb-4">
                        {oo.items.map((item, i) => (
                          <div key={i} className="flex justify-between text-sm py-1 border-b border-gray-100 last:border-0">
                            <span className="font-medium text-gray-800">{item.quantity}x {item.name}</span>
                            <span className="font-bold text-gray-900">₹{item.subtotal}</span>
                          </div>
                        ))}
                        <div className="flex justify-between text-sm pt-2 mt-1 border-t border-gray-200 font-bold">
                          <span className="text-gray-500">Subtotal</span>
                          <span className="text-[#E03C31]">₹{oo.subtotal}</span>
                        </div>
                      </div>

                      <div className="flex gap-3 flex-wrap">
                        {oo.status === 'Preparing' && (
                          <Button className="flex-1 transform hover:scale-[1.02] transition-transform" onClick={() => handleUpdateOrderStatus(order.orderId, 'Ready')}>Mark Ready</Button>
                        )}
                        {oo.status === 'Ready' && (
                          <Button className="flex-1 transform hover:scale-[1.02] transition-transform" variant="primary" onClick={() => handleUpdateOrderStatus(order.orderId, 'Picked Up')}>Mark Picked Up</Button>
                        )}
                        {/* Cash Received — only show if counter + still PENDING */}
                        {isCounter && order.paymentStatus === 'PENDING' && (
                          <button
                            onClick={() => setCashConfirm(order.orderId)}
                            className="flex items-center gap-2 px-4 py-2 text-sm font-bold text-emerald-700 bg-emerald-50 border-2 border-emerald-300 rounded-xl hover:bg-emerald-100 hover:border-emerald-400 hover:scale-105 transition-all shadow-sm"
                          >
                            <CheckCircle size={16} /> Cash Received
                          </button>
                        )}
                        {/* Already collected badge */}
                        {isCounter && order.paymentStatus === 'PAID' && (
                          <span className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl">
                            <CheckCircle size={13} /> Cash Collected
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MENU TAB */}
        {activeTab === 'menu' && (
          <div className="space-y-6">
            <div className="flex justify-end">
              <Button onClick={() => {
                setEditingItem(null);
                setNewItem({ name: '', price: '', description: '', emoji: '🍲', type: 'veg', isUnlimited: true, stock: 0 });
                setShowAddForm(!showAddForm);
              }}>
                {showAddForm ? 'Cancel' : '+ Add Menu Item'}
              </Button>
            </div>

            {showAddForm && (
              <form onSubmit={handleSaveItem} className="bg-white p-6 rounded-xl border border-brand border-dashed shadow-sm space-y-4 animate-slide-in">
                <h3 className="font-bold text-lg text-gray-900">{editingItem ? 'Edit Food Item' : 'Add New Food Item'}</h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Input label="Item Name" required value={newItem.name} onChange={e => setNewItem({...newItem, name: e.target.value})} />
                  <Input label="Price (₹)" type="number" required value={newItem.price} onChange={e => setNewItem({...newItem, price: e.target.value})} />
                  <Input label="Emoji Icon" value={newItem.emoji} onChange={e => setNewItem({...newItem, emoji: e.target.value})} />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Input label="Short Description" value={newItem.description} onChange={e => setNewItem({...newItem, description: e.target.value})} />
                  <div className="flex flex-col gap-1.5">
                    <label className="text-sm font-semibold text-gray-700">Type</label>
                    <select className="px-4 py-2.5 bg-white border border-gray-200 rounded-lg focus:ring-2 focus:ring-brand focus:outline-none" value={newItem.type} onChange={e => setNewItem({...newItem, type: e.target.value})}>
                      <option value="veg">Vegetarian</option>
                      <option value="nonveg">Non-Vegetarian</option>
                    </select>
                  </div>
                </div>
                <div className="flex items-center gap-4 bg-gray-50 p-4 rounded-lg">
                  <label className="flex items-center gap-2 font-medium cursor-pointer">
                    <input type="checkbox" checked={newItem.isUnlimited} onChange={e => setNewItem({...newItem, isUnlimited: e.target.checked})} className="w-4 h-4 text-brand focus:ring-brand border-gray-300 rounded" />
                    Unlimited Stock?
                  </label>
                  {!newItem.isUnlimited && (
                    <Input label="Current Stock Count" type="number" required value={newItem.stock} onChange={e => setNewItem({...newItem, stock: e.target.value})} />
                  )}
                </div>
                <Button type="submit" variant="primary">{editingItem ? 'Save Changes' : 'Create Item'}</Button>
              </form>
            )}

            <div className="bg-white rounded-xl border border-gray-100 overflow-hidden shadow-sm">
              <table className="w-full text-left">
                <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                  <tr>
                    <th className="px-6 py-4">Item</th>
                    <th className="px-6 py-4">Price</th>
                    <th className="px-6 py-4 hidden sm:table-cell">Type</th>
                    <th className="px-6 py-4 hidden md:table-cell">Stock Status</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {menu.length === 0 ? (
                    <tr><td colSpan="5" className="px-6 py-8 text-center text-gray-500">Your menu is empty. Add some items above!</td></tr>
                  ) : (
                    menu.map(item => (
                      <tr key={item._id} className="hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <span className="text-2xl">{item.emoji}</span>
                            <span className="font-bold text-gray-900">{item.name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-extrabold text-[#E03C31]">₹{item.price}</td>
                        <td className="px-6 py-4 hidden sm:table-cell">
                          <Badge variant={item.type === 'veg' ? 'veg' : 'nonveg'}>{item.type}</Badge>
                        </td>
                        <td className="px-6 py-4 hidden md:table-cell">
                          {item.isUnlimited ? (
                            <Badge variant="success">Unlimited</Badge>
                          ) : (
                            <Badge variant={item.stock > 0 ? "warning" : "danger"}>
                              {item.stock > 0 ? `${item.stock} left` : 'Out of Stock'}
                            </Badge>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex justify-end gap-2">
                            <button onClick={() => {
                              setEditingItem(item);
                              setNewItem({ ...item });
                              setShowAddForm(true);
                            }} className="text-blue-600 hover:text-blue-800 text-sm font-semibold transition-colors">Edit</button>
                            <span className="text-gray-300">|</span>
                            <button onClick={() => handleDeleteItem(item._id)} className="text-red-600 hover:text-red-800 text-sm font-semibold transition-colors">Delete</button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>

    {/* ── Cash Received Confirmation Modal ─────────────────────────────── */}
    {cashConfirm && (
      <>
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]" onClick={() => !cashLoading && setCashConfirm(null)} />
        <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-sm bg-white rounded-2xl shadow-2xl z-[201] p-8 text-center">
          <div className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <Banknote size={32} className="text-emerald-600" />
          </div>
          <h2 className="text-xl font-extrabold text-gray-900 mb-2">Confirm Cash Received</h2>
          <p className="text-gray-500 text-sm mb-6">
            You are confirming that you have physically collected the cash payment for order <span className="font-bold text-gray-800">{cashConfirm?.slice(-8).toUpperCase()}</span>.
            <br /><br />
            This will mark the payment as <span className="font-bold text-emerald-600">PAID</span> and update revenue analytics immediately.
          </p>
          <div className="flex gap-3">
            <button
              onClick={() => setCashConfirm(null)}
              disabled={cashLoading}
              className="flex-1 px-4 py-3 rounded-xl border border-gray-200 text-gray-600 font-bold text-sm hover:bg-gray-50 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleCashReceived}
              disabled={cashLoading}
              className="flex-1 px-4 py-3 rounded-xl bg-emerald-600 text-white font-bold text-sm hover:bg-emerald-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-70"
            >
              {cashLoading ? <Spinner size="sm" /> : <CheckCircle size={16} />}
              {cashLoading ? 'Processing...' : 'Yes, Confirm'}
            </button>
          </div>
        </div>
      </>
    )}

    {/* ── Toast Notification ──────────────────────────────────────────────── */}
    {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
    </>
  );
}