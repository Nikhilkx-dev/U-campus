import React from 'react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';
import OrderStatusBadge from '../orders/OrderStatusBadge';

export default function OrdersTable({ orders, onRefund, onFlag }) {
  if (!orders || orders.length === 0) {
    return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-gray-100">No orders found.</div>;
  }

  return (
    <div className="overflow-x-auto bg-white rounded-xl border border-gray-100 shadow-sm">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
            <th className="px-6 py-4">Order ID</th>
            <th className="px-6 py-4">Customer</th>
            <th className="px-6 py-4">Amount</th>
            <th className="px-6 py-4">Order Status</th>
            <th className="px-6 py-4">Payment</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {orders.map((order) => {
            const isRefundable = order.paymentStatus === 'REFUND_PENDING';
            
            return (
              <tr key={order.orderId} className={`transition-colors ${order.isFlagged ? 'bg-orange-50/50' : 'hover:bg-gray-50/50'}`}>
                <td className="px-6 py-4">
                  <p className="font-mono text-sm font-bold text-gray-900">{order.orderId.slice(-8).toUpperCase()}</p>
                  <p className="text-xs text-gray-500">{new Date(order.createdAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute:'2-digit' })}</p>
                </td>
                <td className="px-6 py-4">
                  <p className="font-medium text-gray-900 line-clamp-1">{order.userName}</p>
                </td>
                <td className="px-6 py-4">
                  <p className="font-extrabold text-[#E03C31]">₹{order.totalAmount}</p>
                </td>
                <td className="px-6 py-4">
                  <OrderStatusBadge status={order.status} type="order" />
                </td>
                <td className="px-6 py-4">
                  <OrderStatusBadge status={order.paymentStatus} type="payment" />
                </td>
                <td className="px-6 py-4 text-right flex justify-end gap-2 items-center h-full">
                  {order.isFlagged && (
                    <span title={order.flagReason} className="cursor-help mr-2 text-xl">🚩</span>
                  )}
                  
                  {isRefundable && (
                    <Button 
                      size="sm" 
                      variant="primary" 
                      onClick={() => {
                        if(window.confirm('Process refund for this order?')) onRefund(order.orderId);
                      }}
                    >
                      Process Refund
                    </Button>
                  )}
                  
                  <Button 
                    size="sm" 
                    variant="outline" 
                    onClick={() => {
                      const reason = window.prompt(order.isFlagged ? 'Update flag reason or leave blank to unflag:' : 'Enter flag reason:');
                      if (reason !== null) onFlag(order.orderId, reason);
                    }}
                  >
                    {order.isFlagged ? 'Unflag' : 'Flag'}
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}