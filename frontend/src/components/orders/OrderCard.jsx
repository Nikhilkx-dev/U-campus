import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import PaymentButton from '../payment/PaymentButton';
import { Clock, Eye, XCircle, RotateCcw, Banknote, CreditCard } from 'lucide-react';

const STATUS_CONFIG = {
  'Payment Pending': { color: 'text-amber-700 bg-amber-50 border-amber-100', dot: 'bg-amber-500' },
  'Preparing':       { color: 'text-blue-700 bg-blue-50 border-blue-100',    dot: 'bg-blue-500 animate-pulse' },
  'Ready':           { color: 'text-indigo-700 bg-indigo-50 border-indigo-100', dot: 'bg-indigo-500 animate-pulse' },
  'Picked Up':       { color: 'text-emerald-700 bg-emerald-50 border-emerald-100', dot: 'bg-emerald-500' },
  'Cancelled':       { color: 'text-rose-700 bg-rose-50 border-rose-100',    dot: 'bg-rose-500' },
};

const STATUS_TIMELINE = ['Payment Pending', 'Preparing', 'Ready', 'Picked Up'];

export default function OrderCard({ order, onCancel, onPaymentSuccess, onReorder }) {
  const { _id, orderId, createdAt, outletOrders, totalAmount, status, paymentStatus, paymentMethod } = order;
  const [timeLeft, setTimeLeft] = useState(0);
  const [prevStatus, setPrevStatus] = useState(status);
  const [statusChanged, setStatusChanged] = useState(false);

  const isCancellableStatus = ['Payment Pending', 'Preparing'].includes(status);
  const isPast = ['Picked Up', 'Cancelled'].includes(status);
  const isCounter = paymentMethod === 'PAY_AT_COUNTER';
  const showTimeline = !isPast && status !== 'Cancelled';
  const currentStep = STATUS_TIMELINE.indexOf(status);

  // Detect live status change (via socket update)
  useEffect(() => {
    if (status !== prevStatus) {
      setStatusChanged(true);
      setPrevStatus(status);
      const t = setTimeout(() => setStatusChanged(false), 2000);
      return () => clearTimeout(t);
    }
  }, [status, prevStatus]);

  useEffect(() => {
    if (!isCancellableStatus) return;
    const tick = () => {
      const remaining = new Date(createdAt).getTime() + 5 * 60 * 1000 - Date.now();
      setTimeLeft(remaining > 0 ? remaining : 0);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [createdAt, isCancellableStatus]);

  const canCancel   = isCancellableStatus && timeLeft > 0;
  const minutesLeft = Math.floor(timeLeft / 60000);
  const secondsLeft = Math.floor((timeLeft % 60000) / 1000);
  const totalItems  = outletOrders.reduce((s, o) => s + o.items.reduce((is, i) => is + i.quantity, 0), 0);
  const showPayment = paymentStatus === 'PENDING' && status === 'Payment Pending' && !isCounter;
  const statusCfg   = STATUS_CONFIG[status] || STATUS_CONFIG['Payment Pending'];

  return (
    <div className={`bg-white rounded-2xl border overflow-hidden transition-all duration-300 hover:shadow-lg ${
      statusChanged ? 'border-emerald-400 shadow-emerald-100 shadow-lg' : 
      isPast ? 'border-gray-100 opacity-80 hover:opacity-100' : 
      'border-gray-100 hover:border-orange-200 hover:shadow-orange-50'
    }`}>
      {/* Color top strip */}
      <div className={`h-1 w-full ${status === 'Picked Up' ? 'bg-emerald-500' : status === 'Cancelled' ? 'bg-rose-400' : 'bg-gradient-to-r from-[#E03C31] to-[#ff9f1c]'}`} />

      {/* Header */}
      <div className="flex justify-between items-start p-5 pb-4 border-b border-gray-50">
        <div>
          <p className="text-xs font-black text-gray-400 uppercase tracking-widest mb-0.5">
            #{orderId?.slice(-6) || _id.slice(-6).toUpperCase()}
          </p>
          <p className="text-sm font-semibold text-gray-600 flex items-center gap-1.5">
            <Clock size={13} className="text-gray-400" />
            {new Date(createdAt).toLocaleString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl border text-xs font-bold ${statusCfg.color}`}>
            <span className={`w-1.5 h-1.5 rounded-full ${statusCfg.dot}`} />
            {status}
          </span>
          {/* Payment method badge */}
          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-xs font-bold ${
            isCounter 
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
              : paymentStatus === 'SUCCESS' || paymentStatus === 'PAID'
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' 
                : 'bg-gray-50 text-gray-500 border border-gray-200'
          }`}>
            {isCounter ? <Banknote size={10} /> : <CreditCard size={10} />}
            {isCounter ? 'Paid' : (paymentStatus === 'SUCCESS' || paymentStatus === 'PAID') ? 'Paid' : 'Pending'}
          </span>
        </div>
      </div>

      {/* Order Timeline (for active orders) */}
      {showTimeline && (
        <div className="px-5 pt-4">
          <div className="flex items-center gap-0">
            {STATUS_TIMELINE.map((step, idx) => {
              const isDone    = idx <= currentStep;
              const isActive  = idx === currentStep;
              const isLast    = idx === STATUS_TIMELINE.length - 1;
              return (
                <React.Fragment key={step}>
                  <div className="flex flex-col items-center">
                    <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all ${
                      isDone 
                        ? isActive ? 'border-[#E03C31] bg-[#E03C31]' : 'border-emerald-500 bg-emerald-500'
                        : 'border-gray-200 bg-white'
                    }`}>
                      {isDone && !isActive && (
                        <svg className="w-2.5 h-2.5 text-white" fill="none" viewBox="0 0 12 12">
                          <path d="M2 6l3 3 5-5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                      {isActive && <div className="w-2 h-2 rounded-full bg-white" />}
                    </div>
                    <p className={`text-[9px] font-bold mt-1 whitespace-nowrap ${isActive ? 'text-[#E03C31]' : isDone ? 'text-emerald-600' : 'text-gray-300'}`}>
                      {step === 'Payment Pending' ? 'Ordered' : step === 'Picked Up' ? 'Done' : step}
                    </p>
                  </div>
                  {!isLast && (
                    <div className={`flex-1 h-0.5 mb-4 transition-all ${idx < currentStep ? 'bg-emerald-500' : 'bg-gray-100'}`} />
                  )}
                </React.Fragment>
              );
            })}
          </div>
        </div>
      )}

      {/* Items body */}
      <div className="p-5 space-y-3">
        {outletOrders.map((outlet, idx) => (
          <div key={idx} className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-orange-50 flex items-center justify-center text-xl flex-shrink-0">
              {outlet.outletIcon || '🏪'}
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="font-bold text-gray-900 text-sm">{outlet.outletName}</h4>
              <p className="text-xs text-gray-500 font-medium truncate mt-0.5">
                {outlet.items.map(i => `${i.quantity}× ${i.name}`).join(', ')}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Footer */}
      <div className="px-5 pb-5 space-y-3">
        <div className="flex justify-between items-center pt-3 border-t border-gray-50">
          <div>
            <p className="text-xs font-semibold text-gray-400">{totalItems} item{totalItems !== 1 ? 's' : ''}</p>
            <p className="text-xl font-black text-gray-900">₹{totalAmount}</p>
          </div>

          <div className="flex gap-2 items-center flex-wrap justify-end">
            {canCancel && (
              <div className="flex flex-col items-end">
                <button
                  onClick={() => onCancel(_id)}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-rose-600 bg-rose-50 border border-rose-100 rounded-xl hover:bg-rose-100 transition-colors"
                >
                  <XCircle size={13} /> Cancel
                </button>
                <span className="text-[10px] text-orange-500 font-bold mt-1">
                  {minutesLeft}:{secondsLeft.toString().padStart(2, '0')} left
                </span>
              </div>
            )}

            {/* Reorder button (past orders) */}
            {isPast && status === 'Picked Up' && onReorder && (
              <button
                onClick={() => onReorder(order)}
                className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-[#E03C31] bg-orange-50 border border-orange-100 rounded-xl hover:bg-orange-100 transition-colors"
              >
                <RotateCcw size={13} /> Reorder
              </button>
            )}

            {!showPayment && (
              <Link href={`/orders/${_id}`}>
                <button className="flex items-center gap-1.5 px-4 py-2 text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 rounded-xl hover:border-[#E03C31] hover:text-[#E03C31] transition-all">
                  <Eye size={14} /> Details
                </button>
              </Link>
            )}
          </div>
        </div>


        {showPayment && (
          <PaymentButton ucampusOrderId={_id} amount={totalAmount} onSuccess={onPaymentSuccess} />
        )}
      </div>
    </div>
  );
}