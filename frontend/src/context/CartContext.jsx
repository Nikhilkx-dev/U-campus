'use client';
import React, { createContext, useContext, useState, useEffect } from 'react';

const CartContext = createContext({});

export function CartProvider({ children }) {
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // Load cart from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('ucampus_cart');
    if (saved) {
      try { setCart(JSON.parse(saved)); } catch (e) { console.error('Cart parse err', e); }
    }
  }, []);

  // Save cart to localStorage on change
  useEffect(() => {
    localStorage.setItem('ucampus_cart', JSON.stringify(cart));
  }, [cart]);

  // Cart contains: { item: MenuItem, qty: number, outletId: string, outletName: string, outletIcon: string }
  const addToCart = (item, outletId, outletName, outletIcon) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item._id === item._id);
      if (existing) {
        return prev.map((c) => c.item._id === item._id ? { ...c, qty: c.qty + 1 } : c);
      }
      return [...prev, { item, qty: 1, outletId, outletName, outletIcon }];
    });
    setIsCartOpen(true);
  };

  const removeFromCart = (itemId) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item._id === itemId);
      if (existing?.qty === 1) return prev.filter((c) => c.item._id !== itemId);
      return prev.map((c) => c.item._id === itemId ? { ...c, qty: c.qty - 1 } : c);
    });
  };

  const updateQty = (itemId, newQty) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((c) => c.item._id !== itemId));
    } else {
      setCart((prev) => prev.map((c) => c.item._id === itemId ? { ...c, qty: newQty } : c));
    }
  };

  const clearCart = () => setCart([]);
  const toggleCart = () => setIsCartOpen(!isCartOpen);
  const openCart = () => setIsCartOpen(true);
  const closeCart = () => setIsCartOpen(false);

  // Computed values
  const totalItems = cart.reduce((sum, c) => sum + c.qty, 0);
  const subtotal = cart.reduce((sum, c) => sum + (c.item.price * c.qty), 0);
  
  // Tax logic
  const gstAmount = Math.round(subtotal * 0.05); // 5% GST
  const platformFee = subtotal > 0 ? 10 : 0; // Flat 10
  const grandTotal = subtotal + gstAmount + platformFee;

  return (
    <CartContext.Provider value={{ 
      cart, addToCart, removeFromCart, updateQty, clearCart, 
      totalItems, subtotal, gstAmount, platformFee, grandTotal,
      isCartOpen, toggleCart, openCart, closeCart 
    }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
