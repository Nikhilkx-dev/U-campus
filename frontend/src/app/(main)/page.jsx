'use client';
import React, { useState, useEffect, useRef } from 'react';
import VendorGrid from '@/components/vendors/VendorGrid';
import { api } from '@/lib/api';
import { Search, X, ChevronRight } from 'lucide-react';

const CATEGORY_ICONS = {
  'All':          '🍽️',
  'Chai':         '☕',
  'North Indian': '🍛',
  'Desserts':     '🍦',
  'Cafe':         '☕',
  'Juices':       '🧃',
  'Momos':        '🥟',
  'Chinese':      '🍜',
  'South Indian': '🥞',
  'Healthy':      '🥗',
  'Fast Food':    '🍔',
};

const FLOATING_EMOJIS = ['☕','🍔','🥟','🍛','🍦','🧃'];

export default function Home() {
  const [vendors,          setVendors]          = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState(null);
  const [searchQuery,      setSearchQuery]      = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const inputRef = useRef(null);

  useEffect(() => {
    api.vendors.getAll()
      .then((data) => setVendors(data.vendors || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const categories = ['All', ...new Set(vendors.map((v) => v.category).filter(Boolean))];

  const filteredVendors = vendors.filter((vendor) => {
    const q             = searchQuery.toLowerCase();
    const matchesSearch = !q
      || vendor.name.toLowerCase().includes(q)
      || (vendor.tag || '').toLowerCase().includes(q)
      || (vendor.category || '').toLowerCase().includes(q);
    const matchesCategory = selectedCategory === 'All' || vendor.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const openCount  = vendors.filter((v) => v.isOpen).length;
  const totalCount = vendors.length;

  return (
    <div className="flex flex-col gap-10 pb-10 animate-fade-in">

      {/* ── Hero Section ──────────────────────────────────────── */}
      <div className="relative rounded-3xl overflow-hidden" style={{
        background: 'linear-gradient(135deg, #B51B10 0%, #E03C31 45%, #e8431a 75%, #ff9f1c 100%)',
        padding: 'clamp(48px, 10vw, 88px) clamp(24px, 6vw, 72px)',
      }}>
        {/* Dot grid texture */}
        <div className="absolute inset-0 opacity-[0.06]" style={{
          backgroundImage: 'radial-gradient(circle, #fff 1.5px, transparent 1.5px)',
          backgroundSize: '28px 28px',
        }} />
        {/* Glowing orbs */}
        <div className="absolute -top-24 -right-24 w-96 h-96 bg-yellow-400 rounded-full opacity-10 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-rose-900 rounded-full opacity-20 blur-3xl" />

        {/* Floating food emojis */}
        {FLOATING_EMOJIS.map((e, i) => (
          <span key={i} className="absolute text-3xl pointer-events-none select-none" style={{
            opacity: 0.12,
            fontSize: `${28 + (i % 3) * 10}px`,
            top: `${10 + (i * 14) % 70}%`,
            left:  i % 2 === 0 ? `${4 + i * 9}%` : undefined,
            right: i % 2 !== 0 ? `${4 + i * 7}%` : undefined,
            transform: `rotate(${i % 2 === 0 ? -18 : 14}deg)`,
          }}>{e}</span>
        ))}

        <div className="relative z-10 text-center max-w-3xl mx-auto">
          {/* Pill badge */}
          <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm border border-white/20 rounded-full px-4 py-1.5 text-white text-xs font-bold uppercase tracking-widest mb-6">
            🎓 Chitkara University · Campus Food
          </div>

          <h1 className="text-white font-black leading-[1.05] mb-5" style={{
            fontSize: 'clamp(32px, 7vw, 64px)',
            letterSpacing: '-1.5px',
            textShadow: '0 2px 20px rgba(0,0,0,.2)',
          }}>
            What are you<br />
            <span className="opacity-90">craving today?</span>
          </h1>

          <p className="text-white/80 font-medium mb-8" style={{ fontSize: 'clamp(14px, 2vw, 18px)' }}>
            {openCount > 0
              ? <><span className="text-white font-extrabold">{openCount}</span> outlets open · Order ahead, skip the queue</>
              : `${totalCount} campus outlets — browse & plan your next meal`}
          </p>

          {/* Search bar */}
          <div className="relative max-w-lg mx-auto">
            <div className="absolute left-5 top-1/2 -translate-y-1/2 text-gray-400">
              <Search size={20} />
            </div>
            <input
              ref={inputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search outlets, cuisines, or dishes…"
              className="w-full py-4 pl-14 pr-14 rounded-2xl border-none outline-none text-gray-900 font-medium text-base"
              style={{
                boxShadow: '0 8px 32px rgba(0,0,0,.25), 0 2px 8px rgba(0,0,0,.1)',
              }}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-5 top-1/2 -translate-y-1/2 w-7 h-7 bg-gray-100 rounded-full flex items-center justify-center text-gray-500 hover:bg-gray-200 transition-colors"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Quick stats */}
          <div className="flex items-center justify-center gap-6 mt-8 text-white/80 text-sm font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
              {openCount} Open Now
            </div>
            <div className="h-4 w-px bg-white/20" />
            <div>🍔 {totalCount} Total Outlets</div>
            <div className="h-4 w-px bg-white/20" />
            <div>⚡ Instant Orders</div>
          </div>
        </div>
      </div>

      {/* ── Category Pills ─────────────────────────────────────── */}
      {!loading && vendors.length > 0 && (
        <div>
          <div className="flex gap-2.5 overflow-x-auto pb-1" style={{ scrollbarWidth: 'none' }}>
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap px-4 py-2.5 rounded-xl text-sm font-bold transition-all duration-200 border ${
                    active
                      ? 'bg-gradient-to-r from-[#E03C31] to-[#e8431a] text-white border-transparent shadow-lg shadow-red-100'
                      : 'bg-white text-gray-600 border-gray-100 hover:border-orange-200 hover:text-[#E03C31] hover:shadow-sm'
                  }`}
                >
                  <span>{CATEGORY_ICONS[cat] || '🍴'}</span>
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Error state ─────────────────────────────────────────── */}
      {error && (
        <div className="flex items-center gap-4 p-5 rounded-2xl bg-red-50 border-2 border-red-100 text-red-700 font-semibold">
          <span className="text-2xl">⚠️</span>
          <p>Could not load outlets — {error}. Is the backend running?</p>
        </div>
      )}

      {/* ── Results section ──────────────────────────────────────── */}
      <div>
        <div className="flex justify-between items-end mb-6 gap-4 flex-wrap">
          <div>
            <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">
              {searchQuery
                ? `Results for "${searchQuery}"`
                : selectedCategory === 'All'
                  ? '🏪 All Outlets'
                  : `${CATEGORY_ICONS[selectedCategory] || ''} ${selectedCategory}`}
            </h2>
            {!loading && (
              <p className="text-sm font-semibold text-gray-400 mt-1">
                {filteredVendors.length} outlet{filteredVendors.length !== 1 ? 's' : ''} found
              </p>
            )}
          </div>

          {(searchQuery || selectedCategory !== 'All') && (
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-gray-200 text-sm font-bold text-gray-600 hover:border-red-200 hover:text-[#E03C31] transition-all shadow-sm"
            >
              <X size={14} />
              Clear filters
            </button>
          )}
        </div>

        {/* No results */}
        {!loading && !error && filteredVendors.length === 0 && vendors.length > 0 && (
          <div className="text-center py-20 bg-white rounded-2xl border-2 border-dashed border-gray-200">
            <div className="text-5xl mb-4">🔍</div>
            <h3 className="text-xl font-extrabold text-gray-900 mb-2">No outlets found</h3>
            <p className="text-gray-500 font-medium mb-6">Try a different search term or category.</p>
            <button
              onClick={() => { setSearchQuery(''); setSelectedCategory('All'); }}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-[#E03C31] to-[#e8431a] text-white font-bold text-sm shadow-md hover:opacity-90 transition-opacity"
            >
              Show all outlets <ChevronRight size={16} />
            </button>
          </div>
        )}

        <VendorGrid vendors={filteredVendors} isLoading={loading} />
      </div>
    </div>
  );
}