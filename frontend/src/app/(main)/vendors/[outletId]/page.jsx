'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useCart } from '@/context/CartContext';
import MenuItemCard from '@/components/vendors/MenuItemCard';
import Spinner from '@/components/ui/Spinner';
import { Star, Clock, ChevronLeft, Filter } from 'lucide-react';
import Link from 'next/link';

const FILTER_TABS = ['All', 'Veg', 'Non-Veg', 'Popular'];

export default function VendorMenuPage() {
  const { outletId } = useParams();
  const { cart, addToCart, removeFromCart } = useCart();

  const [vendor, setVendor]   = useState(null);
  const [menu,   setMenu]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter,  setFilter]  = useState('All');

  useEffect(() => {
    if (!outletId) return;
    Promise.all([api.vendors.getOne(outletId), api.vendors.getMenu(outletId)])
      .then(([vendorData, menuData]) => {
        setVendor(vendorData.vendor || null);
        setMenu(menuData.items || []);
      })
      .catch((err) => console.error('Error loading vendor data:', err))
      .finally(() => setLoading(false));
  }, [outletId]);

  const handleAddToCart    = (itemId) => {
    const menuItem = menu.find((m) => m._id === itemId);
    if (!menuItem) return;
    addToCart(menuItem, vendor.outletId, vendor.name, vendor.icon);
  };
  const handleRemoveFromCart = (itemId) => removeFromCart(itemId);

  const filteredMenu = menu.filter((item) => {
    if (filter === 'All')     return true;
    if (filter === 'Veg')     return item.type === 'veg';
    if (filter === 'Non-Veg') return item.type === 'nonveg';
    if (filter === 'Popular') return item.isPopular;
    return true;
  });

  if (loading) return <div className="py-24 flex justify-center"><Spinner size="lg" /></div>;
  if (!vendor) return (
    <div className="py-20 text-center">
      <div className="text-5xl mb-4">😕</div>
      <h2 className="text-xl font-bold text-gray-900">Outlet not found</h2>
      <Link href="/vendors" className="mt-4 inline-block text-[#E03C31] font-semibold hover:underline">← Back to all outlets</Link>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto animate-fade-in pb-12">
      {/* Back navigation */}
      <Link href="/vendors" className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-[#E03C31] transition-colors mb-6 group">
        <ChevronLeft size={18} className="group-hover:-translate-x-1 transition-transform" />
        All Outlets
      </Link>

      {/* Vendor Hero Banner */}
      <div className="relative bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden mb-8">
        {/* Gradient banner */}
        <div className="h-32 bg-gradient-to-r from-[#E03C31] to-[#ff9f1c] relative">
          <div className="absolute inset-0 opacity-10" style={{
            backgroundImage: 'radial-gradient(circle, #fff 1px, transparent 1px)',
            backgroundSize: '20px 20px',
          }} />
          {!vendor.isOpen && (
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
              <span className="bg-gray-900 text-white text-sm font-black px-5 py-1.5 rounded-full uppercase tracking-widest">
                Currently Closed
              </span>
            </div>
          )}
        </div>

        {/* Info panel */}
        <div className="px-8 pb-6">
          <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-end -mt-10 relative z-10">
            {/* Outlet icon */}
            <div className="w-20 h-20 rounded-2xl bg-white border-4 border-white shadow-xl flex items-center justify-center text-4xl flex-shrink-0">
              {vendor.icon || '🏪'}
            </div>
            <div className="flex-1 pb-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-extrabold text-gray-900 tracking-tight">{vendor.name}</h1>
                {vendor.isOpen && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">
                    <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                    Open Now
                  </span>
                )}
              </div>
              <p className="text-gray-500 font-medium mt-0.5">{vendor.tag || vendor.category}</p>
              <div className="flex items-center gap-4 mt-3 text-sm font-semibold">
                <div className="flex items-center gap-1.5 text-gray-700">
                  <Star size={15} className="text-amber-400 fill-amber-400" />
                  <span>4.8 (200+ ratings)</span>
                </div>
                <div className="flex items-center gap-1.5 text-gray-500">
                  <Clock size={15} />
                  <span>{vendor.prepTimeMins || 15}–{(vendor.prepTimeMins || 15) + 5} min</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Closed notice */}
      {!vendor.isOpen && (
        <div className="flex items-center gap-3 bg-amber-50 border border-amber-100 text-amber-800 p-4 rounded-2xl mb-6 font-medium">
          <span className="text-xl">🌙</span>
          <p>This outlet is currently closed. You can browse the menu but placing orders is disabled.</p>
        </div>
      )}

      {/* Menu filter tabs */}
      <div className="flex items-center gap-2 mb-6">
        <Filter size={16} className="text-gray-400" />
        <div className="flex gap-2 flex-wrap">
          {FILTER_TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={`px-4 py-2 rounded-xl text-sm font-bold transition-all border ${
                filter === tab
                  ? 'bg-gray-900 text-white border-transparent shadow-md'
                  : 'bg-white text-gray-600 border-gray-100 hover:border-gray-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <span className="ml-auto text-sm font-semibold text-gray-400">
          {filteredMenu.length} items
        </span>
      </div>

      {/* Menu Grid */}
      {filteredMenu.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredMenu.map((item) => (
            <MenuItemCard
              key={item._id}
              item={item}
              cartQty={cart.find((c) => c.item._id === item._id)?.qty || 0}
              onAddToCart={() => vendor.isOpen ? handleAddToCart(item._id) : alert('Outlet is closed.')}
              onRemoveFromCart={handleRemoveFromCart}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
          <span className="text-5xl block mb-3">🍽️</span>
          <h3 className="font-extrabold text-gray-900 text-lg mb-1">No items here</h3>
          <p className="text-gray-500 font-medium">
            {filter !== 'All' ? `No ${filter} items available.` : "This outlet hasn't added menu items yet."}
          </p>
          {filter !== 'All' && (
            <button onClick={() => setFilter('All')} className="mt-4 px-5 py-2 bg-gray-900 text-white text-sm font-bold rounded-xl hover:bg-gray-800 transition-colors">
              Show all items
            </button>
          )}
        </div>
      )}
    </div>
  );
}