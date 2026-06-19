'use client';
import React from 'react';
import Link from 'next/link';
import { ShoppingCart, LayoutDashboard, ClipboardList, LogOut, Shield } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export default function Navbar({ user, onLogout }) {
  const { totalItems, toggleCart } = useCart();

  return (
    <header className="sticky top-0 z-50 w-full bg-white/80 backdrop-blur-xl border-b border-gray-100/80 shadow-sm transition-all duration-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          
          {/* Brand Logo */}
          <Link href="/" className="flex items-center gap-2.5 focus:outline-none group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E03C31] to-[#ff6b52] flex items-center justify-center text-white font-black text-xl group-hover:scale-105 transition-transform duration-300 shadow-md shadow-red-100">
              U
            </div>
            <span className="font-extrabold text-xl tracking-tight text-gray-900">
              UCampus
            </span>
          </Link>

          {/* Navigation Links (Desktop) */}
          <nav className="hidden md:flex gap-1 items-center">
            <Link href="/vendors" className="px-4 py-2 text-sm font-semibold text-gray-600 rounded-lg hover:text-[#E03C31] hover:bg-red-50 transition-all">
              Outlets
            </Link>
            {user?.role === 'student' && (
              <Link href="/orders" className="px-4 py-2 text-sm font-semibold text-gray-600 rounded-lg hover:text-[#E03C31] hover:bg-red-50 transition-all flex items-center gap-1.5">
                <ClipboardList size={16} />
                My Orders
              </Link>
            )}
            {user?.role === 'vendor' && (
              <Link href="/vendors/dashboard" className="px-4 py-2 text-sm font-semibold text-gray-600 rounded-lg hover:text-[#E03C31] hover:bg-red-50 transition-all flex items-center gap-1.5">
                <LayoutDashboard size={16} />
                Dashboard
              </Link>
            )}
            {user?.role === 'admin' && (
              <Link href="/admin/dashboard" className="px-4 py-2 text-sm font-semibold text-gray-600 rounded-lg hover:text-[#E03C31] hover:bg-red-50 transition-all flex items-center gap-1.5">
                <Shield size={16} />
                Admin Panel
              </Link>
            )}
          </nav>

          {/* Auth/Profile Section */}
          <div className="flex items-center gap-3">
            {/* Cart Button - Students & Guests only */}
            {(!user || user.role === 'student') && (
              <button 
                onClick={toggleCart} 
                className="relative p-2.5 text-gray-600 hover:text-[#E03C31] transition-colors rounded-xl hover:bg-red-50 focus:outline-none"
              >
                <ShoppingCart size={22} />
                {totalItems > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex items-center justify-center w-5 h-5 text-xs font-black text-white bg-[#E03C31] rounded-full shadow-sm">
                    {totalItems > 9 ? '9+' : totalItems}
                  </span>
                )}
              </button>
            )}

            {user ? (
              <div className="flex items-center gap-3 ml-1">
                {/* User avatar chip */}
                <div className="hidden sm:flex items-center gap-2.5 px-3 py-1.5 bg-gray-50 border border-gray-100 rounded-xl">
                  <div className="w-6 h-6 bg-gradient-to-br from-[#E03C31] to-[#ff6b52] rounded-full flex items-center justify-center text-white text-xs font-black">
                    {user.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <span className="text-sm font-semibold text-gray-700">
                    {user.name?.split(' ')[0]}
                  </span>
                </div>
                <button 
                  onClick={onLogout}
                  className="flex items-center gap-1.5 px-3 py-2 text-sm font-semibold text-gray-500 rounded-xl hover:bg-red-50 hover:text-red-600 transition-all"
                >
                  <LogOut size={16} />
                  <span className="hidden sm:inline">Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link href="/login">
                  <button className="px-4 py-2 text-sm font-bold text-gray-600 rounded-xl hover:bg-gray-100 transition-all">
                    Log in
                  </button>
                </Link>
                <Link href="/register">
                  <button className="px-4 py-2 text-sm font-bold text-white bg-gradient-to-r from-[#E03C31] to-[#e8431a] rounded-xl hover:opacity-90 transition-all shadow-md shadow-red-100 hover:shadow-lg hover:shadow-red-100">
                    Sign up
                  </button>
                </Link>
              </div>
            )}
          </div>

        </div>
      </div>
    </header>
  );
}