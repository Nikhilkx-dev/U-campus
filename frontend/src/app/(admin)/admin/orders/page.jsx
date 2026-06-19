'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { Filter, Clock, Search, Receipt, RefreshCw, X, ChevronLeft, ChevronRight, Wifi, WifiOff, Package, IndianRupee } from 'lucide-react';
import { api } from '../../../../lib/api';
import Spinner from '../../../../components/ui/Spinner';
import { useSocket } from '../../../../hooks/useSocket';

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalOrders, setTotalOrders] = useState(0);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [flashIds, setFlashIds] = useState(new Set());

  const { isConnected, on, off } = useSocket();
  const LIMIT = 20;

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const params = { limit: LIMIT, page };
      if (statusFilter) params.status = statusFilter;
      const response = await api.orders.getAll(params);
      const data = response.data || response;
      const ordersData = data.orders || [];
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setTotalPages(data.pages || 1);
      setTotalOrders(data.total || 0);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Socket.IO — live order updates
  useEffect(() => {
    const handleNewOrder = (order) => {
      setOrders(prev => {
        const exists = prev.find(o => o._id === order._id || o.orderId === order.orderId);
        if (exists) return prev;
        return [order, ...prev].slice(0, LIMIT);
      });
      setTotalOrders(prev => prev + 1);
      // Flash animation for new order
      setFlashIds(prev => new Set(prev).add(order._id));
      setTimeout(() => {
        setFlashIds(prev => {
          const next = new Set(prev);
          next.delete(order._id);
          return next;
        });
      }, 3000);
    };

    const handleOrderUpdate = (updated) => {
      setOrders(prev => prev.map(o =>
        (o._id === updated._id || o.orderId === updated.orderId)
          ? { ...o, ...updated }
          : o
      ));
    };

    // payment:received fires when vendor confirms counter cash
    const handlePaymentReceived = (updated) => {
      setOrders(prev => prev.map(o =>
        (o._id === updated._id || o.orderId === updated.orderId)
          ? { ...o, paymentStatus: 'PAID', cashReceivedAt: updated.cashReceivedAt, receivedByVendor: updated.receivedByVendor }
          : o
      ));
    };

    on('order:new', handleNewOrder);
    on('order:updated', handleOrderUpdate);
    on('payment:received', handlePaymentReceived);
    on('dashboard:refresh', () => fetchOrders(true));

    return () => {
      off('order:new', handleNewOrder);
      off('order:updated', handleOrderUpdate);
      off('payment:received', handlePaymentReceived);
      off('dashboard:refresh');
    };
  }, [on, off, fetchOrders]);

  const getStatusStyle = (status) => {
    const styles = {
      'Payment Pending': 'bg-amber-50 text-amber-700 border-amber-100',
      'Preparing': 'bg-blue-50 text-blue-700 border-blue-100',
      'Ready': 'bg-indigo-50 text-indigo-700 border-indigo-100',
      'Picked Up': 'bg-emerald-50 text-emerald-700 border-emerald-100',
      'Cancelled': 'bg-rose-50 text-rose-700 border-rose-100',
    };
    return styles[status] || 'bg-gray-50 text-gray-700 border-gray-200';
  };

  const getPaymentBadge = (method, status) => {
    // Counter orders — always show as Paid
    if (method === 'PAY_AT_COUNTER')
      return { label: '✅ Paid', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    // Online payments
    if (status === 'SUCCESS' || status === 'PAID')
      return { label: '💳 Paid', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
    if (status === 'PENDING')
      return { label: '⏳ Pending', style: 'bg-orange-50 text-orange-700 border-orange-200' };
    if (status === 'FAILED')
      return { label: '🔴 Failed', style: 'bg-rose-50 text-rose-700 border-rose-200' };
    if (status === 'REFUND_PENDING')
      return { label: '🔄 Refunding', style: 'bg-purple-50 text-purple-700 border-purple-200' };
    if (status === 'REFUNDED')
      return { label: '✓ Refunded', style: 'bg-gray-50 text-gray-700 border-gray-200' };
    return { label: status || method, style: 'bg-gray-50 text-gray-600 border-gray-200' };
  };

  const filteredOrders = orders.filter(order => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    return (order.orderId || order._id || '').toLowerCase().includes(q)
        || (order.userName || '').toLowerCase().includes(q)
        || (order.userEmail || '').toLowerCase().includes(q);
  });

  // Summary stats — count PAY_AT_COUNTER as paid regardless of paymentStatus
  const totalRevenue = orders.reduce((s, o) => {
    if (o.paymentMethod === 'PAY_AT_COUNTER') return s + o.totalAmount;
    if (['SUCCESS', 'PAID'].includes(o.paymentStatus)) return s + o.totalAmount;
    return s;
  }, 0);
  const totalPaid = orders.filter(o => o.paymentMethod === 'PAY_AT_COUNTER' || ['SUCCESS', 'PAID'].includes(o.paymentStatus)).length;

  if (loading && orders.length === 0) return <div className="flex h-full items-center justify-center"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Platform Orders</h1>
          <p className="text-gray-500 font-medium mt-1 flex items-center gap-2">
            Live feed · {totalOrders} total orders
            {isConnected
              ? <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold"><Wifi size={12} /> Live</span>
              : <span className="inline-flex items-center gap-1 text-gray-400 text-xs font-bold"><WifiOff size={12} /> Offline</span>
            }
          </p>
        </div>
        <button
          onClick={() => fetchOrders(true)}
          className="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 text-gray-600 font-bold rounded-xl text-sm hover:border-[#E03C31] hover:text-[#E03C31] transition-all shadow-sm"
        >
          <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">Total Orders</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{totalOrders}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-1"><IndianRupee size={11} /> Revenue</p>
          <p className="text-2xl font-extrabold text-emerald-600 mt-1">₹{totalRevenue.toLocaleString()}</p>
        </div>
        <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-wider">This Page</p>
          <p className="text-2xl font-extrabold text-gray-900 mt-1">{filteredOrders.length}</p>
        </div>
        <div className="bg-emerald-50 p-4 rounded-xl border border-emerald-200 shadow-sm">
          <p className="text-xs font-bold text-emerald-600 uppercase tracking-wider">✅ Total Paid</p>
          <p className="text-2xl font-extrabold text-emerald-700 mt-1">{totalPaid}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-wrap gap-4 items-center">
        <div className="flex items-center bg-gray-50 border border-gray-200 rounded-xl px-4 py-2.5 flex-1 min-w-[280px] focus-within:border-[#E03C31] focus-within:ring-1 focus-within:ring-[#E03C31] transition-all">
          <Search size={18} className="text-gray-400 mr-3" />
          <input
            type="text"
            placeholder="Search Order ID, Customer name or email..."
            className="bg-transparent border-none outline-none text-sm w-full font-medium placeholder-gray-400"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="relative">
          <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none">
            <Filter size={16} className="text-gray-400" />
          </div>
          <select
            className="bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl focus:ring-[#E03C31] focus:border-[#E03C31] block pl-10 pr-8 py-2.5 shadow-sm appearance-none cursor-pointer"
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
          >
            <option value="">All Statuses</option>
            <option value="Payment Pending">Payment Pending</option>
            <option value="Preparing">Preparing</option>
            <option value="Ready">Ready</option>
            <option value="Picked Up">Picked Up</option>
            <option value="Cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50/80 text-gray-500 border-b border-gray-100 uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4 font-bold">Order ID & Time</th>
                <th className="px-6 py-4 font-bold">Customer</th>
                <th className="px-6 py-4 font-bold">Amount</th>
                <th className="px-6 py-4 font-bold">Status</th>
                <th className="px-6 py-4 font-bold">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((order) => {
                const badge = getPaymentBadge(order.paymentMethod, order.paymentStatus);
                const isNew = flashIds.has(order._id);
                return (
                  <tr
                    key={order._id}
                    onClick={() => setSelectedOrder(order)}
                    className={`transition-all cursor-pointer group ${isNew ? 'bg-emerald-50 animate-pulse' : 'hover:bg-gray-50/50'}`}
                  >
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-gray-100 flex items-center justify-center text-gray-500 group-hover:bg-orange-50 group-hover:text-[#E03C31] transition-colors">
                          <Receipt size={18} strokeWidth={2.5} />
                        </div>
                        <div>
                          <p className="font-bold text-gray-900 group-hover:text-[#E03C31] transition-colors text-base tracking-wide">
                            {order.orderId ? order.orderId.slice(-8).toUpperCase() : `#${order._id.slice(-6).toUpperCase()}`}
                          </p>
                          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 mt-0.5">
                            <Clock size={12} />
                            {new Date(order.createdAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p className="text-gray-900 font-bold text-base">{order.userName || 'Guest'}</p>
                      <p className="text-xs font-medium text-gray-500 mt-0.5">{order.userEmail || 'N/A'}</p>
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-extrabold text-gray-900 text-base">₹{order.totalAmount}</p>
                      <p className="text-xs font-medium text-gray-500 mt-0.5">
                        {order.outletOrders?.reduce((sum, oo) => sum + oo.items.length, 0) || 0} items
                      </p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs font-bold uppercase tracking-wide shadow-sm ${getStatusStyle(order.status)}`}>
                        {order.status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs font-bold shadow-sm ${badge.style}`}>
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <Receipt size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 font-medium text-base">No orders match your filters.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/50">
            <p className="text-sm text-gray-500 font-medium">
              Page {page} of {totalPages} · {totalOrders} orders
            </p>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage(p => Math.max(1, p - 1))}
                className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-lg hover:border-[#E03C31] hover:text-[#E03C31] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                disabled={page >= totalPages}
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                className="flex items-center gap-1 px-3 py-2 text-sm font-bold text-gray-600 bg-white border border-gray-200 rounded-lg hover:border-[#E03C31] hover:text-[#E03C31] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]" onClick={() => setSelectedOrder(null)} />
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg max-h-[85vh] overflow-y-auto bg-white rounded-2xl shadow-2xl z-[201] animate-fade-in">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex justify-between items-center z-10">
              <div>
                <h2 className="font-extrabold text-gray-900 text-lg">
                  Order {selectedOrder.orderId?.slice(-8).toUpperCase() || `#${selectedOrder._id.slice(-6).toUpperCase()}`}
                </h2>
                <p className="text-sm text-gray-500 font-medium">
                  {new Date(selectedOrder.createdAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                </p>
              </div>
              <button onClick={() => setSelectedOrder(null)} className="p-2 bg-gray-100 rounded-full hover:bg-gray-200 transition-colors">
                <X size={16} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Customer */}
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Customer</h3>
                <p className="font-bold text-gray-900">{selectedOrder.userName || 'Guest'}</p>
                <p className="text-sm text-gray-500">{selectedOrder.userEmail || 'N/A'}</p>
              </div>

              {/* Status + Payment */}
              <div className="flex gap-3">
                <span className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs font-bold uppercase ${getStatusStyle(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </span>
                {(() => {
                  const b = getPaymentBadge(selectedOrder.paymentMethod, selectedOrder.paymentStatus);
                  return <span className={`inline-flex items-center px-3 py-1.5 rounded-xl border text-xs font-bold ${b.style}`}>{b.label}</span>;
                })()}
              </div>

              {/* Items */}
              <div>
                <h3 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-3">Ordered Items</h3>
                <div className="space-y-4">
                  {selectedOrder.outletOrders?.map((outlet, idx) => (
                    <div key={idx} className="bg-gray-50 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-gray-200">
                        <span className="text-lg">{outlet.outletIcon || '🏪'}</span>
                        <span className="font-bold text-gray-900 text-sm">{outlet.outletName}</span>
                        <span className={`ml-auto text-xs font-bold px-2 py-0.5 rounded-lg ${getStatusStyle(outlet.status)}`}>{outlet.status}</span>
                      </div>
                      {outlet.items.map((item, i) => (
                        <div key={i} className="flex justify-between text-sm py-1.5">
                          <span className="text-gray-700 font-medium">{item.emoji || '🍽️'} {item.quantity}× {item.name}</span>
                          <span className="font-bold text-gray-900">₹{item.subtotal}</span>
                        </div>
                      ))}
                      <div className="flex justify-between text-sm pt-2 mt-2 border-t border-gray-200 font-bold">
                        <span className="text-gray-500">Outlet Subtotal</span>
                        <span className="text-gray-900">₹{outlet.subtotal}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Totals */}
              <div className="bg-gray-50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-gray-500">Subtotal</span><span className="font-semibold">₹{selectedOrder.subtotal}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Tax</span><span className="font-semibold">₹{selectedOrder.taxAmount || 0}</span></div>
                <div className="flex justify-between"><span className="text-gray-500">Platform Fee</span><span className="font-semibold">₹{selectedOrder.platformFee || 0}</span></div>
                <div className="flex justify-between pt-2 border-t border-gray-200 text-lg font-extrabold">
                  <span>Total</span>
                  <span className="text-[#E03C31]">₹{selectedOrder.totalAmount}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}