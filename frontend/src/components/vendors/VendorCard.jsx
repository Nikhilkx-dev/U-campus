'use client';
import React from 'react';
import Link from 'next/link';
import { Clock, Star } from 'lucide-react';

export default function VendorCard({ vendor }) {
  const { outletId, name, icon, category, tag, isOpen, rating, prepTimeMins } = vendor;

  return (
    <Link href={`/vendors/${outletId}`} className="block h-full group">
      <div className={`relative h-full bg-white rounded-2xl border transition-all duration-300 overflow-hidden
        ${isOpen 
          ? 'border-gray-100 hover:border-orange-200 hover:shadow-xl hover:shadow-orange-50 hover:-translate-y-1' 
          : 'border-gray-200 opacity-70 grayscale-[0.3]'}
      `}>
        {/* Gradient top bar */}
        <div className={`h-1.5 w-full bg-gradient-to-r from-[#E03C31] to-[#ff9f1c] transition-all duration-300 ${isOpen ? 'opacity-100' : 'opacity-30'}`} />

        {/* Closed Overlay */}
        {!isOpen && (
          <div className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-10 flex items-center justify-center">
            <span className="bg-gray-800 text-white text-xs font-black px-4 py-1.5 rounded-full shadow-lg uppercase tracking-widest">
              Closed
            </span>
          </div>
        )}

        <div className="p-5 flex flex-col h-full">
          {/* Header: Icon + Tag */}
          <div className="flex justify-between items-start mb-4">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-50 to-red-50 flex items-center justify-center text-3xl shadow-inner border border-orange-100 group-hover:scale-105 transition-transform duration-300">
              {icon || '🏪'}
            </div>
            {isOpen && (
              <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-100 px-2.5 py-1 rounded-full">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse" />
                Open
              </span>
            )}
          </div>

          {/* Info */}
          <div className="flex-1">
            <h3 className="text-lg font-extrabold text-gray-900 group-hover:text-[#E03C31] transition-colors line-clamp-1 tracking-tight">
              {name}
            </h3>
            <p className="text-sm font-medium text-gray-500 mt-0.5">{category}</p>
            {tag && (
              <p className="text-xs text-gray-400 mt-1 line-clamp-1">{tag}</p>
            )}
          </div>

          {/* Footer */}
          <div className="mt-4 pt-4 flex items-center justify-between text-sm font-semibold text-gray-500 border-t border-gray-100">
            <div className="flex items-center gap-1.5">
              <Star size={14} className="text-amber-400 fill-amber-400" />
              <span className="text-gray-700">{rating ? rating.toFixed(1) : 'New'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <Clock size={14} className="text-gray-400" />
              <span>{prepTimeMins} min</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}