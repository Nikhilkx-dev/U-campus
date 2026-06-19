// src/app/(main)/orders/[orderId]/page.jsx
'use client';
import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '../../../../lib/api';
import OrderStatusBadge from '../../../../components/orders/OrderStatusBadge';
import PaymentButton from '../../../../components/payment/PaymentButton';
import Spinner from '../../../../components/ui/Spinner';
import Button from '../../../../components/ui/Button';

export default function OrderDetailPage() {
  const { orderId } = useParams();
  const router = useRouter();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchOrder = async () => {
    try {
      const response = await api.orders.getReceipt(orderId);
      // receipt endpoint returns { success, data: { receipt } }
      setOrder(response.data?.receipt || response.receipt || response.data || null);
    } catch (err) {
      setError('Failed to load order details.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!orderId) return;
    
    // Initial fetch
    fetchOrder();

    // Connect to live updates stream
    const sse = api.orders.streamStatus(orderId);
    
    sse.addEventListener('status', (e) => {
      try {
        const data = JSON.parse(e.data);
        setOrder(prev => {
          if (!prev) return prev;
          // Update the specific statuses dynamically
          return {
            ...prev,
            orderStatus: data.status,
            payment: {
              ...prev.payment,
              status: data.paymentStatus
            },
            vendorBreakdown: prev.vendorBreakdown?.map(vb => {
              const updatedOutlet = data.outletStatuses?.find(os => os.outletId === vb.outletId);
              if (updatedOutlet) {
                return { ...vb, status: updatedOutlet.status };
              }
              return vb;
            })
          };
        });
      } catch (err) {}
    });

    sse.addEventListener('done', () => sse.close());
    sse.addEventListener('error', () => sse.close());

    return () => sse.close();
  }, [orderId]);

  if (loading) return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center">
      <Spinner size="lg" />
      <p className="mt-4 text-gray-500 font-medium">Loading order...</p>
    </div>
  );

  if (error || !order) return (
    <div className="text-center py-20 bg-white rounded-xl border border-gray-100">
      <span className="text-4xl">😕</span>
      <h2 className="text-xl font-bold text-gray-900 mt-4">{error || 'Order not found'}</h2>
      <button onClick={() => router.push('/orders')} className="mt-4 text-[#E03C31] hover:underline font-semibold">
        ← Back to my orders
      </button>
    </div>
  );

  const showPayment = order.payment?.status === 'PENDING' && order.orderStatus === 'Payment Pending';

  return (
    <div className="max-w-2xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-8">
        <button 
          onClick={() => router.push('/orders')}
          className="text-gray-500 hover:text-gray-900 font-medium text-sm flex items-center gap-2 transition-colors"
        >
          ← Back to orders
        </button>
        <OrderStatusBadge status={order.orderStatus} />
      </div>

      {/* Order Card */}
      <div className="bg-white rounded-2xl border border-gray-100 overflow-hidden shadow-sm">
        {/* Order ID & Time */}
        <div className="p-6 bg-gray-50/50 border-b border-gray-100">
          <div className="flex justify-between items-start">
            <div>
              <h1 className="text-xl font-extrabold text-gray-900">
                Order {order.orderId?.slice(-8) || orderId.slice(-8)}
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                {new Date(order.placedAt || order.createdAt).toLocaleDateString('en-IN', {
                  weekday: 'short', month: 'short', day: 'numeric',
                  hour: '2-digit', minute: '2-digit',
                })}
              </p>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className={`text-xs font-bold uppercase px-3 py-1 rounded-full ${
                order.payment?.status === 'SUCCESS'    ? 'bg-green-50 text-green-700' :
                order.payment?.status === 'PENDING' ? 'bg-amber-50 text-amber-700' :
                order.payment?.status === 'FAILED'  ? 'bg-red-50 text-red-700' :
                order.payment?.status === 'REFUNDED'? 'bg-purple-50 text-purple-700' :
                'bg-gray-50 text-gray-600'
              }`}>
                💳 {order.payment?.status || 'UNKNOWN'}
              </span>
            </div>
          </div>
        </div>

        {/* Items */}
        <div className="p-6 space-y-6">
          {(order.vendorBreakdown || order.outletOrders)?.map((outlet, idx) => (
            <div key={idx}>
              <div className="flex items-center gap-3 mb-4">
                <span className="text-2xl">{outlet.outletIcon || '🏪'}</span>
                <h3 className="font-bold text-gray-900 text-lg">{outlet.outletName}</h3>
              </div>
              <div className="space-y-3 ml-10">
                {outlet.items?.map((item, i) => (
                  <div key={i} className="flex justify-between items-center py-2 border-b border-gray-50 last:border-0">
                    <div className="flex items-center gap-3">
                      <span className="text-sm">{item.emoji || '🍽️'}</span>
                      <div>
                        <p className="font-semibold text-gray-900 text-sm">{item.name}</p>
                        <p className="text-xs text-gray-400">× {item.quantity}</p>
                      </div>
                    </div>
                    <p className="font-bold text-gray-900 text-sm">₹{item.subtotal || (item.price * item.quantity)}</p>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Total */}
        <div className="p-6 bg-gray-50/50 border-t border-gray-100">
          <div className="flex justify-between items-center">
            <span className="text-gray-600 font-medium">Total</span>
            <span className="text-2xl font-extrabold text-[#E03C31]">₹{order.totalAmount}</span>
          </div>
        </div>

        {/* Payment Button */}
        {showPayment && (
          <div className="p-6 border-t border-gray-100">
            <PaymentButton 
              ucampusOrderId={orderId}
              amount={order.totalAmount}
              onSuccess={fetchOrder}
            />
          </div>
        )}
      </div>
    </div>
  );
}