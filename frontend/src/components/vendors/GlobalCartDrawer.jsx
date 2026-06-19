'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../lib/AuthContext';
import { api } from '../../lib/api';
import Button from '../ui/Button';
import PaymentButton from '../payment/PaymentButton';
import { CreditCard, Banknote, CheckCircle, ShieldCheck } from 'lucide-react';

export default function GlobalCartDrawer() {
  const { 
    cart, isCartOpen, closeCart, updateQty, removeFromCart, 
    subtotal, gstAmount, platformFee, grandTotal, totalItems, clearCart
  } = useCart();
  const { user } = useAuth();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('UPI'); // 'UPI' or 'PAY_AT_COUNTER'
  const [orderPlaced, setOrderPlaced] = useState(null); // holds the placed order for Razorpay flow
  const [showSuccess, setShowSuccess] = useState(false);

  // Group cart items by outlet
  const cartByOutlet = cart.reduce((acc, current) => {
    if (!acc[current.outletId]) {
      acc[current.outletId] = {
        outletName: current.outletName,
        outletIcon: current.outletIcon,
        items: []
      };
    }
    acc[current.outletId].items.push(current);
    return acc;
  }, {});

  const handleCheckout = async () => {
    if (!user) {
      alert('Please log in to place an order.');
      closeCart();
      router.push('/login');
      return;
    }
    
    setLoading(true);
    try {
      // Format exactly as the backend expects
      const payloadCartByOutlet = Object.keys(cartByOutlet).reduce((acc, outletId) => {
        acc[outletId] = cartByOutlet[outletId].items.map(c => ({
          menuItemId: c.item._id,
          qty: c.qty
        }));
        return acc;
      }, {});

      const payload = {
        cartByOutlet: payloadCartByOutlet,
        paymentMethod: paymentMethod
      };

      const response = await api.orders.place(payload);
      const order = response.data?.order || response.order;

      if (paymentMethod === 'PAY_AT_COUNTER') {
        // Counter payment: order is placed and goes directly to Preparing
        setShowSuccess(true);
        clearCart();
        setTimeout(() => {
          setShowSuccess(false);
          closeCart();
          router.push('/orders');
        }, 2000);
      } else {
        // Online payment: save order for Razorpay flow
        setOrderPlaced(order);
      }
    } catch (err) {
      alert(err?.response?.data?.message || err?.message || 'Failed to place order.');
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = () => {
    clearCart();
    setOrderPlaced(null);
    closeCart();
    router.push('/orders');
  };

  const handleBackToCart = () => {
    setOrderPlaced(null);
  };

  // Success animation overlay
  if (showSuccess) {
    return (
      <>
        <div className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] transition-opacity duration-300 ${isCartOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`} />
        <div className={`fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[101] transform transition-transform duration-300 ease-in-out flex flex-col items-center justify-center ${isCartOpen ? 'translate-x-0' : 'translate-x-full'}`}>
          <div className="text-center animate-fade-in">
            <div className="w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-6 animate-bounce">
              <CheckCircle size={48} className="text-emerald-600" />
            </div>
            <h2 className="text-2xl font-extrabold text-gray-900 mb-2">Order Placed! 🎉</h2>
            <p className="text-gray-500 font-medium">Pay at the counter when you pick up</p>
            <div className="mt-4 inline-flex items-center gap-2 px-4 py-2 bg-yellow-50 border border-yellow-200 rounded-xl text-yellow-700 text-sm font-bold">
              💵 Pay at Counter
            </div>
          </div>
        </div>
      </>
    );
  }

  return (
    <>
      {/* Overlay Backdrop */}
      <div 
        className={`fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] transition-opacity duration-300 ${isCartOpen ? 'opacity-100 visible' : 'opacity-0 invisible'}`}
        onClick={closeCart}
      />

      {/* Drawer */}
      <div className={`fixed top-0 right-0 h-full w-full max-w-md bg-white shadow-2xl z-[101] transform transition-transform duration-300 ease-in-out flex flex-col ${isCartOpen ? 'translate-x-0' : 'translate-x-full'}`}>
        
        {/* Header */}
        <div className="flex justify-between items-center p-6 border-b border-gray-100 bg-white">
          <h2 className="text-xl font-extrabold text-gray-900 flex items-center gap-2">
            {orderPlaced ? 'Complete Payment' : 'Your Cart'}
            {!orderPlaced && (
              <span className="bg-[#E03C31] text-white text-xs px-2 py-1 rounded-full animate-pulse">
                {totalItems}
              </span>
            )}
          </h2>
          <button onClick={() => { closeCart(); setOrderPlaced(null); }} className="p-2 text-gray-400 hover:text-gray-600 transition-colors bg-gray-50 rounded-full hover:bg-gray-100">
            ✕
          </button>
        </div>

        {/* Razorpay Payment Flow — Order already placed, show payment button */}
        {orderPlaced ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-full max-w-sm space-y-6">
              <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto">
                <ShieldCheck size={32} className="text-blue-600" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-gray-900 mb-1">Complete Your Payment</h3>
                <p className="text-gray-500 text-sm font-medium">Order #{orderPlaced.orderId?.slice(-6) || orderPlaced._id?.slice(-6)}</p>
              </div>
              <div className="bg-gray-50 rounded-xl p-4 text-left space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Amount</span>
                  <span className="font-bold text-gray-900">₹{orderPlaced.totalAmount}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Method</span>
                  <span className="font-bold text-blue-600">Online Payment</span>
                </div>
              </div>
              <PaymentButton 
                ucampusOrderId={orderPlaced._id} 
                amount={orderPlaced.totalAmount} 
                onSuccess={handlePaymentSuccess} 
              />
              <button onClick={handleBackToCart} className="text-sm text-gray-500 hover:text-gray-700 font-medium transition-colors">
                ← Back to cart
              </button>
            </div>
          </div>
        ) : cart.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center animate-fade-in">
            <span className="text-6xl mb-4 opacity-50 block animate-bounce">🛒</span>
            <h3 className="text-xl font-bold text-gray-900">Your cart is empty</h3>
            <p className="text-gray-500 mt-2">Looks like you haven't added anything yet.</p>
            <Button onClick={closeCart} className="mt-6" variant="outline">Browse Menu</Button>
          </div>
        ) : (
          <>
            {/* Scrollable Items Area */}
            <div className="flex-1 overflow-y-auto p-6 bg-gray-50/50">
              <div className="space-y-8">
                {Object.entries(cartByOutlet).map(([outletId, outletData]) => (
                  <div key={outletId} className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm animate-slide-in">
                    <div className="flex items-center gap-2 mb-4 pb-3 border-b border-gray-50">
                      <span className="text-xl">{outletData.outletIcon || '🏪'}</span>
                      <h3 className="font-bold text-gray-900">{outletData.outletName}</h3>
                    </div>
                    <div className="space-y-4">
                      {outletData.items.map(({ item, qty }) => (
                        <div key={item._id} className="flex justify-between items-center group transition-all hover:bg-gray-50 p-2 -mx-2 rounded-lg">
                          <div className="flex-1 pr-4">
                            <h4 className="text-sm font-semibold text-gray-900 line-clamp-1">{item.name}</h4>
                            <p className="text-sm font-bold text-[#E03C31] mt-0.5">₹{item.price * qty}</p>
                          </div>
                          <div className="flex items-center gap-3 bg-gray-50 group-hover:bg-white rounded-lg p-1 border border-gray-200 transition-colors">
                            <button onClick={() => updateQty(item._id, qty - 1)} className="w-7 h-7 flex items-center justify-center rounded-md text-gray-600 hover:bg-white hover:shadow-sm transition-all">-</button>
                            <span className="w-4 text-center text-sm font-bold">{qty}</span>
                            <button onClick={() => updateQty(item._id, qty + 1)} className="w-7 h-7 flex items-center justify-center rounded-md text-gray-600 hover:bg-white hover:shadow-sm transition-all">+</button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Payment Method Selection */}
                <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
                  <h3 className="font-bold text-gray-900 mb-4 text-sm uppercase tracking-wider">Payment Method</h3>
                  <div className="space-y-3">
                    {/* Pay Online */}
                    <button
                      onClick={() => setPaymentMethod('UPI')}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all duration-200 text-left group ${
                        paymentMethod === 'UPI' 
                          ? 'border-[#E03C31] bg-red-50/50 shadow-sm shadow-red-100' 
                          : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                        paymentMethod === 'UPI' ? 'bg-[#E03C31] text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-gray-200'
                      }`}>
                        <CreditCard size={22} />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-gray-900 text-base">Pay Online</p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">UPI • Cards • Netbanking • Wallets</p>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                        paymentMethod === 'UPI' ? 'border-[#E03C31]' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'UPI' && <div className="w-2.5 h-2.5 rounded-full bg-[#E03C31]" />}
                      </div>
                    </button>

                    {/* Pay at Counter */}
                    <button
                      onClick={() => setPaymentMethod('PAY_AT_COUNTER')}
                      className={`w-full flex items-center gap-4 p-4 rounded-xl border-2 transition-all duration-200 text-left group ${
                        paymentMethod === 'PAY_AT_COUNTER' 
                          ? 'border-yellow-500 bg-yellow-50/50 shadow-sm shadow-yellow-100' 
                          : 'border-gray-100 hover:border-gray-200 hover:bg-gray-50'
                      }`}
                    >
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-colors ${
                        paymentMethod === 'PAY_AT_COUNTER' ? 'bg-yellow-500 text-white' : 'bg-gray-100 text-gray-500 group-hover:bg-gray-200'
                      }`}>
                        <Banknote size={22} />
                      </div>
                      <div className="flex-1">
                        <p className="font-bold text-gray-900 text-base">Pay at Counter</p>
                        <p className="text-xs text-gray-500 font-medium mt-0.5">Cash at Counter • Offline Payment</p>
                      </div>
                      <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors ${
                        paymentMethod === 'PAY_AT_COUNTER' ? 'border-yellow-500' : 'border-gray-300'
                      }`}>
                        {paymentMethod === 'PAY_AT_COUNTER' && <div className="w-2.5 h-2.5 rounded-full bg-yellow-500" />}
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Price Breakdown Footer */}
            <div className="p-6 bg-white border-t border-gray-100 shadow-[0_-10px_20px_-10px_rgba(0,0,0,0.05)]">
              <div className="space-y-3 text-sm text-gray-600 mb-6">
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span className="font-semibold text-gray-900">₹{subtotal}</span>
                </div>
                <div className="flex justify-between">
                  <span>GST (5%)</span>
                  <span className="font-semibold text-gray-900">₹{gstAmount}</span>
                </div>
                <div className="flex justify-between">
                  <span>Platform Fee</span>
                  <span className="font-semibold text-gray-900">₹{platformFee}</span>
                </div>
                <div className="flex justify-between pt-3 border-t border-gray-100 text-lg font-extrabold text-gray-900">
                  <span>To Pay</span>
                  <span className="text-[#E03C31]">₹{grandTotal}</span>
                </div>
              </div>
              <Button 
                className="w-full h-14 text-lg transform hover:scale-[1.02] transition-all" 
                onClick={handleCheckout}
                isLoading={loading}
              >
                {paymentMethod === 'PAY_AT_COUNTER' 
                  ? `💵 Place Order • ₹${grandTotal}` 
                  : `💳 Checkout • ₹${grandTotal}`}
              </Button>
            </div>
          </>
        )}
      </div>
    </>
  );
}
