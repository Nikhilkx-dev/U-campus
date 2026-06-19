import React from 'react';
import Button from '../ui/Button';

export default function CartSidebar({ cart, outletId, onUpdateQty, onCheckout, isLoading }) {
  // `cart` is an array of: { item: MenuItem, qty: number }
  const subtotal = cart.reduce((sum, cartItem) => sum + (cartItem.item.price * cartItem.qty), 0);
  
  const handleCheckout = () => {
    // Format cart payload exactly as backend orderService expects:
    // { cartByOutlet: { [outletId]: [{ menuItemId, qty }] }, paymentMethod: 'UPI' }
    const payload = {
      cartByOutlet: {
        [outletId]: cart.map(cartItem => ({
          menuItemId: cartItem.item._id,
          qty: cartItem.qty,
        })),
      },
      paymentMethod: 'UPI',
    };
    onCheckout(payload);
  };

  if (cart.length === 0) {
    return (
      <div className="w-80 bg-white border-l border-gray-100 min-h-[calc(100vh-4rem)] p-6 flex flex-col items-center justify-center text-center">
        <span className="text-5xl mb-4 opacity-50">🛒</span>
        <h3 className="text-lg font-bold text-gray-900">Your cart is empty</h3>
        <p className="text-sm text-gray-500 mt-2">Add some items from the menu to get started.</p>
      </div>
    );
  }

  return (
    <div className="w-80 bg-white border-l border-gray-100 min-h-[calc(100vh-4rem)] flex flex-col sticky top-16">
      <div className="p-6 border-b border-gray-50">
        <h2 className="text-lg font-extrabold text-gray-900 flex justify-between items-center">
          Your Order
          <span className="bg-[#E03C31] text-white text-xs px-2 py-1 rounded-full">
            {cart.length}
          </span>
        </h2>
      </div>

      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {cart.map(({ item, qty }) => (
          <div key={item._id} className="flex justify-between items-start">
            <div className="flex-1 pr-4">
              <div className="flex items-center gap-2">
                <span className="text-xs" aria-hidden="true">{item.emoji}</span>
                <h4 className="text-sm font-semibold text-gray-900 line-clamp-2">{item.name}</h4>
              </div>
              <p className="text-sm font-bold text-[#E03C31] mt-1">₹{item.price * qty}</p>
            </div>
            
            <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-0.5 border border-gray-200">
              <button 
                onClick={() => onUpdateQty(item._id, qty - 1)}
                className="w-6 h-6 flex items-center justify-center rounded text-gray-600 hover:bg-white shadow-sm"
              >
                -
              </button>
              <span className="w-4 text-center text-xs font-bold">{qty}</span>
              <button 
                onClick={() => onUpdateQty(item._id, qty + 1)}
                className="w-6 h-6 flex items-center justify-center rounded text-gray-600 hover:bg-white shadow-sm"
              >
                +
              </button>
            </div>
          </div>
        ))}
      </div>

      <div className="p-6 bg-gray-50 border-t border-gray-100">
        <div className="flex justify-between items-center mb-2 text-xs text-gray-500">
          <span>Payment</span>
          <span className="font-semibold">💳 UPI</span>
        </div>
        <div className="flex justify-between items-center mb-4 text-sm font-medium text-gray-600">
          <span>Subtotal</span>
          <span className="font-bold text-gray-900 text-base">₹{subtotal}</span>
        </div>
        <Button 
          className="w-full" 
          size="lg" 
          onClick={handleCheckout}
          isLoading={isLoading}
        >
          Checkout • ₹{subtotal}
        </Button>
      </div>
    </div>
  );
}