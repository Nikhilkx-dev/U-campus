'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../../../lib/api';
import { useAuth } from '../../../../lib/AuthContext';
import Spinner from '../../../../components/ui/Spinner';
import Badge from '../../../../components/ui/Badge';
import { Search, Download, ChevronLeft, ChevronRight, X, Banknote, CreditCard, Filter } from 'lucide-react';

const FILTERS = [
  { key:'all', label:'All Orders' },
  { key:'today', label:'Today' },
  { key:'week', label:'This Week' },
  { key:'month', label:'This Month' },
  { key:'paid', label:'Paid', param:{paymentStatus:'PAID'} },
  { key:'success', label:'Razorpay', param:{paymentStatus:'SUCCESS'} },
  { key:'pending', label:'Pending', param:{paymentStatus:'PENDING'} },
  { key:'counter', label:'Cash at Counter', param:{paymentMethod:'PAY_AT_COUNTER'} },
  { key:'pickedup', label:'Picked Up', param:{status:'Picked Up'} },
  { key:'cancelled', label:'Cancelled', param:{status:'Cancelled'} },
];

const getPaymentBadge = (method, status) => {
  if (method === 'PAY_AT_COUNTER') return { label:'✅ Paid', cls:'bg-emerald-50 text-emerald-700' };
  if (status === 'SUCCESS' || status === 'PAID') return { label:'💳 Paid', cls:'bg-emerald-50 text-emerald-700' };
  if (status === 'PENDING') return { label:'⏳ Pending', cls:'bg-orange-50 text-orange-700' };
  if (status === 'FAILED') return { label:'🔴 Failed', cls:'bg-red-50 text-red-700' };
  return { label: status, cls:'bg-gray-50 text-gray-600' };
};

const getStatusBadge = (status) => {
  const map = { Preparing:'bg-yellow-50 text-yellow-700', Ready:'bg-blue-50 text-blue-700', 'Picked Up':'bg-emerald-50 text-emerald-700', Cancelled:'bg-red-50 text-red-700' };
  return map[status] || 'bg-gray-50 text-gray-600';
};

export default function VendorOrderHistory() {
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [selectedOrder, setSelectedOrder] = useState(null);

  const fetchOrders = useCallback(async (p = 1) => {
    if (!user?.outletId) return;
    setLoading(true);
    try {
      const params = { page: p, limit: 20 };
      const filter = FILTERS.find(f => f.key === activeFilter);
      if (filter?.param) Object.assign(params, filter.param);

      // Date filters
      const now = new Date();
      if (activeFilter === 'today') {
        params.from = now.toISOString().slice(0,10);
        params.to = now.toISOString().slice(0,10);
      } else if (activeFilter === 'week') {
        const d = new Date(now); d.setDate(d.getDate() - 7);
        params.from = d.toISOString().slice(0,10);
      } else if (activeFilter === 'month') {
        const d = new Date(now); d.setMonth(d.getMonth() - 1);
        params.from = d.toISOString().slice(0,10);
      }

      if (search.trim()) params.search = search.trim();

      const res = await api.orders.getVendorOrders(user.outletId, params);
      const data = res.data || res;
      setOrders(data.orders || []);
      setTotalPages(data.pages || 1);
      setTotal(data.total || 0);
      setPage(p);
    } catch (err) { console.error('Failed to fetch orders:', err); }
    finally { setLoading(false); }
  }, [user, activeFilter, search]);

  useEffect(() => {
    if (!authLoading && user?.outletId) fetchOrders(1);
  }, [authLoading, user, fetchOrders]);

  const exportCSV = () => {
    const header = 'Order ID,Date,Customer,Email,Amount,Status,Payment Method,Payment Status\n';
    const rows = orders.map(o =>
      `${o.orderId},${new Date(o.createdAt).toLocaleString()},${o.userName},${o.userEmail},${o.totalAmount},${o.status},${o.paymentMethod},${o.paymentStatus}`
    ).join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a'); a.href = url; a.download = `orders-${new Date().toISOString().slice(0,10)}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  if (authLoading) return <div className="p-20 flex justify-center"><Spinner size="lg" /></div>;
  if (!user || user.role !== 'vendor') return <div className="p-20 text-center text-red-500 font-bold">Unauthorized</div>;

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900">Order History</h1>
          <p className="text-gray-500 mt-1">{total} total orders</p>
        </div>
        <button onClick={exportCSV} className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white font-bold rounded-xl hover:bg-gray-800 transition-colors text-sm">
          <Download size={16}/> Export CSV
        </button>
      </div>

      {/* Search + Filters */}
      <div className="space-y-4">
        <div className="relative">
          <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400"/>
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchOrders(1)}
            placeholder="Search order ID, customer name, or email..."
            className="w-full pl-11 pr-4 py-3 bg-white border border-gray-200 rounded-xl text-sm focus:ring-2 focus:ring-[#E03C31] focus:border-transparent outline-none"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => { setActiveFilter(f.key); }}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors ${activeFilter === f.key ? 'bg-[#E03C31] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}
            >{f.label}</button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-12 flex justify-center"><Spinner size="lg"/></div>
        ) : orders.length === 0 ? (
          <div className="p-12 text-center">
            <span className="text-4xl block mb-3 opacity-50">📭</span>
            <p className="text-gray-500 font-medium">No orders found for the selected filters.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-gray-50 text-xs font-bold text-gray-500 uppercase">
                <tr>
                  <th className="px-5 py-3">Order ID & Time</th>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Items</th>
                  <th className="px-5 py-3">Amount</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {orders.map(order => {
                  const pymt = getPaymentBadge(order.paymentMethod, order.paymentStatus);
                  const oo = order.outletOrders?.find(x => x.outletId === user.outletId);
                  const itemCount = oo?.items?.reduce((s,it) => s + it.quantity, 0) || 0;
                  return (
                    <tr key={order._id} onClick={() => setSelectedOrder(order)} className="hover:bg-gray-50/50 cursor-pointer transition-colors">
                      <td className="px-5 py-4">
                        <p className="font-bold text-gray-900">{order.orderId?.slice(-8).toUpperCase()}</p>
                        <p className="text-xs text-gray-400">{new Date(order.createdAt).toLocaleString()}</p>
                      </td>
                      <td className="px-5 py-4">
                        <p className="font-semibold text-gray-800">{order.userName}</p>
                        <p className="text-xs text-gray-400">{order.userEmail}</p>
                      </td>
                      <td className="px-5 py-4"><span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-bold">{itemCount} items</span></td>
                      <td className="px-5 py-4 font-extrabold text-gray-900">₹{oo?.subtotal || order.totalAmount}</td>
                      <td className="px-5 py-4"><span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${getStatusBadge(oo?.status || order.status)}`}>{oo?.status || order.status}</span></td>
                      <td className="px-5 py-4"><span className={`px-2.5 py-1 rounded-lg text-xs font-bold ${pymt.cls}`}>{pymt.label}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-5 py-4 border-t border-gray-100">
            <p className="text-xs text-gray-500">Page {page} of {totalPages} ({total} orders)</p>
            <div className="flex gap-2">
              <button onClick={() => fetchOrders(page - 1)} disabled={page <= 1}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 transition-colors"><ChevronLeft size={16}/></button>
              <button onClick={() => fetchOrders(page + 1)} disabled={page >= totalPages}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-50 disabled:opacity-30 transition-colors"><ChevronRight size={16}/></button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <>
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[200]" onClick={() => setSelectedOrder(null)}/>
          <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-lg bg-white rounded-2xl shadow-2xl z-[201] max-h-[80vh] overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-lg font-extrabold text-gray-900">Order {selectedOrder.orderId?.slice(-8).toUpperCase()}</h2>
              <button onClick={() => setSelectedOrder(null)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors"><X size={18}/></button>
            </div>
            <div className="p-6 space-y-4">
              {/* Customer */}
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Customer</span>
                <span className="font-bold text-gray-900">{selectedOrder.userName}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Email</span>
                <span className="text-gray-700">{selectedOrder.userEmail}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Date</span>
                <span className="text-gray-700">{new Date(selectedOrder.createdAt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Payment</span>
                <span className={`px-2 py-0.5 rounded-lg text-xs font-bold ${getPaymentBadge(selectedOrder.paymentMethod, selectedOrder.paymentStatus).cls}`}>
                  {getPaymentBadge(selectedOrder.paymentMethod, selectedOrder.paymentStatus).label}
                </span>
              </div>
              {selectedOrder.cashReceivedAt && (
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Cash Received At</span>
                  <span className="text-emerald-600 font-bold">{new Date(selectedOrder.cashReceivedAt).toLocaleString()}</span>
                </div>
              )}
              <hr className="border-gray-100"/>
              {/* Items */}
              <h3 className="font-bold text-gray-900 text-sm">Ordered Items</h3>
              {selectedOrder.outletOrders?.filter(oo => oo.outletId === user.outletId).map((oo, idx) => (
                <div key={idx} className="bg-gray-50 rounded-xl p-4 space-y-2">
                  {oo.items.map((item, i) => (
                    <div key={i} className="flex justify-between text-sm">
                      <span className="text-gray-700">{item.quantity}x {item.name}</span>
                      <span className="font-bold text-gray-900">₹{item.subtotal}</span>
                    </div>
                  ))}
                  <div className="flex justify-between text-sm pt-2 border-t border-gray-200">
                    <span className="font-bold text-gray-500">Subtotal</span>
                    <span className="font-extrabold text-[#E03C31]">₹{oo.subtotal}</span>
                  </div>
                </div>
              ))}
              <div className="flex justify-between text-sm pt-2">
                <span className="font-bold text-gray-900">Total Amount</span>
                <span className="font-extrabold text-xl text-[#E03C31]">₹{selectedOrder.totalAmount}</span>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
