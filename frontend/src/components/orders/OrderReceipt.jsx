import React from 'react';
import Card from '../ui/Card';

export default function OrderReceipt({ receipt }) {
  if (!receipt) return null;

  const { orderId, date, customer, payment, items, summary } = receipt;

  return (
    <Card className="max-w-md mx-auto print:shadow-none print:border-none">
      <div className="p-8 text-center border-b border-gray-100 border-dashed">
        <div className="w-12 h-12 mx-auto rounded-lg bg-[#E03C31] text-white flex items-center justify-center font-bold text-2xl mb-4">
          U
        </div>
        <h2 className="text-xl font-extrabold text-gray-900 uppercase tracking-widest">Receipt</h2>
        <p className="text-sm text-gray-500 mt-1">Order #{orderId.slice(-8).toUpperCase()}</p>
        <p className="text-xs text-gray-400 mt-0.5">{new Date(date).toLocaleString()}</p>
      </div>

      <div className="p-8 space-y-6">
        <div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Customer</p>
          <p className="text-sm font-medium text-gray-900">{customer.name}</p>
          <p className="text-xs text-gray-500">{customer.email}</p>
        </div>

        <div>
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Order Details</p>
          <div className="space-y-3">
            {items.map((item, idx) => (
              <div key={idx} className="flex justify-between items-start text-sm">
                <div className="flex gap-2 text-gray-900">
                  <span className="font-semibold">{item.quantity}x</span>
                  <span>{item.name} <span className="text-xs text-gray-400">({item.outlet})</span></span>
                </div>
                <span className="font-medium">₹{item.subtotal}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 border-dashed">
          <div className="flex justify-between items-center text-lg">
            <span className="font-bold text-gray-900">Total Paid</span>
            <span className="font-extrabold text-[#E03C31]">₹{summary.total}</span>
          </div>
        </div>

        <div className="bg-gray-50 rounded-lg p-4 text-xs flex justify-between">
          <div>
            <p className="text-gray-500 mb-1">Payment Method</p>
            <p className="font-medium text-gray-900">{payment.method}</p>
          </div>
          <div className="text-right">
            <p className="text-gray-500 mb-1">Transaction ID</p>
            <p className="font-medium text-gray-900 font-mono">{payment.transactionId || 'N/A'}</p>
          </div>
        </div>
      </div>
    </Card>
  );
}