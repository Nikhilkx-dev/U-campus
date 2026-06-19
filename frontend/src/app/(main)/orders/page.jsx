'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { api } from '../../../lib/api';
import { useSocket } from '../../../hooks/useSocket';
import OrderCard from '../../../components/orders/OrderCard';
import Spinner from '../../../components/ui/Spinner';
import Link from 'next/link';
import { ClipboardList, ArrowRight, RefreshCw, Wifi, WifiOff } from 'lucide-react';

export default function MyOrdersPage() {
  const [orders, setOrders]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [refreshing, setRefreshing] = useState(false);

  const { isConnected, on, off } = useSocket();

  const fetchOrders = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    else setRefreshing(true);
    try {
      const response   = await api.orders.getMyOrders();
      const ordersData = response.data?.orders || response.orders || [];
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setError(null);
    } catch (err) {
      setError('Failed to load your orders. Please try again.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { fetchOrders(); }, [fetchOrders]);

  // Socket.IO — live status updates for user's own orders
  useEffect(() => {
    const handleOrderUpdate = (updated) => {
      setOrders(prev => prev.map(o =>
        (o._id === updated._id || o.orderId === updated.orderId)
          ? { ...o, ...updated }
          : o
      ));
    };

    const handleNewOrder = (order) => {
      setOrders(prev => {
        const exists = prev.find(o => o._id === order._id || o.orderId === order.orderId);
        if (exists) return prev;
        return [order, ...prev];
      });
    };

    on('order:new', handleNewOrder);
    on('order:updated', handleOrderUpdate);

    return () => {
      off('order:new', handleNewOrder);
      off('order:updated', handleOrderUpdate);
    };
  }, [on, off]);

  const handleCancelOrder = async (mongoId) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    try {
      await api.orders.cancel(mongoId, { reason: 'User requested cancellation' });
      fetchOrders(true);
    } catch (err) {
      alert(err?.response?.data?.message || err?.message || 'Failed to cancel order.');
    }
  };

  const handleReorder = async (order) => {
    try {
      // Rebuild cartByOutlet from existing order
      const cartByOutlet = {};
      for (const oo of order.outletOrders) {
        cartByOutlet[oo.outletId] = oo.items.map(item => ({
          menuItemId: item.menuItemId || item._id,
          qty: item.quantity
        }));
      }
      await api.orders.place({ cartByOutlet, paymentMethod: order.paymentMethod || 'UPI' });
      fetchOrders(true);
      alert('Order placed again! Check your active orders.');
    } catch (err) {
      alert(err?.response?.data?.message || 'Failed to reorder. Some items may be unavailable.');
    }
  };

  const activeOrders = orders.filter(o => !['Picked Up', 'Cancelled'].includes(o.status));
  const pastOrders   = orders.filter(o =>  ['Picked Up', 'Cancelled'].includes(o.status));

  if (loading) return <div className="py-24 flex justify-center"><Spinner size="lg" /></div>;

  if (error) return (
    <div className="max-w-4xl mx-auto py-20 text-center">
      <div className="text-4xl mb-4">😕</div>
      <h2 className="text-xl font-bold text-gray-900 mb-2">{error}</h2>
      <button onClick={() => fetchOrders()} className="mt-4 px-5 py-2.5 bg-[#E03C31] text-white font-bold rounded-xl hover:bg-[#c0392b] transition-colors">
        Retry
      </button>
    </div>
  );

  return (
    <div className="max-w-4xl mx-auto animate-fade-in pb-12">
      {/* Header */}
      <div className="flex justify-between items-end mb-8">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">My Orders</h1>
          <p className="text-gray-500 font-medium mt-1 flex items-center gap-2">
            {orders.length} order{orders.length !== 1 ? 's' : ''} placed
            {isConnected
              ? <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold"><Wifi size={11} /> Live</span>
              : <span className="inline-flex items-center gap-1 text-gray-400 text-xs font-bold"><WifiOff size={11} /> Polling</span>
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

      {orders.length === 0 ? (
        <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-gray-200">
          <div className="w-20 h-20 bg-orange-50 rounded-2xl flex items-center justify-center mx-auto mb-5">
            <ClipboardList size={36} className="text-[#E03C31]" />
          </div>
          <h2 className="text-2xl font-extrabold text-gray-900 mb-2">No orders yet</h2>
          <p className="text-gray-500 font-medium mb-8">You haven&apos;t placed any orders. Start exploring!</p>
          <Link href="/">
            <button className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-[#E03C31] to-[#e8431a] text-white font-bold rounded-xl shadow-md hover:opacity-90 transition-opacity">
              Browse Outlets <ArrowRight size={16} />
            </button>
          </Link>
        </div>
      ) : (
        <div className="space-y-10">
          {/* Active Orders */}
          {activeOrders.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-5">
                <span className="w-2.5 h-2.5 bg-emerald-500 rounded-full animate-pulse" />
                <h2 className="text-lg font-extrabold text-gray-900">Active Orders</h2>
                <span className="bg-emerald-50 text-emerald-700 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-100">
                  {activeOrders.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {activeOrders.map(order => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    onCancel={handleCancelOrder}
                    onPaymentSuccess={() => fetchOrders(true)}
                    onReorder={handleReorder}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Past Orders */}
          {pastOrders.length > 0 && (
            <div>
              <div className="flex items-center gap-3 mb-5">
                <span className="w-2.5 h-2.5 bg-gray-300 rounded-full" />
                <h2 className="text-lg font-extrabold text-gray-900">Past Orders</h2>
                <span className="bg-gray-100 text-gray-600 text-xs font-bold px-2.5 py-1 rounded-full">
                  {pastOrders.length}
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {pastOrders.map(order => (
                  <OrderCard
                    key={order._id}
                    order={order}
                    onCancel={handleCancelOrder}
                    onPaymentSuccess={() => fetchOrders(true)}
                    onReorder={handleReorder}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}