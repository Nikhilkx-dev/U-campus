'use client';
import React from 'react';
import { Flame, Minus, Plus } from 'lucide-react';

export default function MenuItemCard({ item, cartQty = 0, onAddToCart, onRemoveFromCart }) {
  const { _id, name, description, emoji, price, type, isPopular, isAvailable, isUnlimited, stock } = item;
  
  const isOutOfStock = !isAvailable || (!isUnlimited && stock <= 0);
  const maxReached = !isUnlimited && cartQty >= stock;
  const isVeg = type === 'veg';

  return (
    <div className={`group relative bg-white rounded-2xl border transition-all duration-300 overflow-hidden flex flex-col
      ${isOutOfStock 
        ? 'border-gray-200 opacity-60 grayscale-[0.4]' 
        : 'border-gray-100 hover:border-orange-200 hover:shadow-lg hover:shadow-orange-50 hover:-translate-y-0.5'}
    `}>
      {/* Popular ribbon */}
      {isPopular && !isOutOfStock && (
        <div className="absolute top-3 right-3 z-10">
          <span className="flex items-center gap-1 text-xs font-black text-orange-700 bg-orange-50 border border-orange-100 px-2 py-0.5 rounded-full">
            <Flame size={11} className="text-orange-500" />
            Popular
          </span>
        </div>
      )}

      <div className="p-5 flex flex-col flex-1">
        {/* Top row: veg badge + emoji */}
        <div className="flex justify-between items-start mb-3">
          <div className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-xs font-bold
            ${isVeg 
              ? 'border-green-300 text-green-700 bg-green-50' 
              : 'border-red-300 text-red-700 bg-red-50'}
          `}>
            <span className={`w-2 h-2 rounded-full ${isVeg ? 'bg-green-600' : 'bg-red-600'}`} />
            {isVeg ? 'Veg' : 'Non-Veg'}
          </div>
          <span className="text-3xl" aria-hidden="true">{emoji || '🍲'}</span>
        </div>

        {/* Name + Price */}
        <h4 className="font-extrabold text-gray-900 text-base leading-tight group-hover:text-[#E03C31] transition-colors">{name}</h4>
        <p className="text-xl font-black text-[#E03C31] mt-1">₹{price}</p>

        {description && (
          <p className="text-xs text-gray-500 mt-2 line-clamp-2 leading-relaxed flex-1">
            {description}
          </p>
        )}

        {/* Stock warning */}
        {!isUnlimited && !isOutOfStock && stock <= 5 && (
          <p className="text-xs font-bold text-orange-600 bg-orange-50 px-2 py-1 rounded-lg mt-3 inline-block self-start">
            Only {stock} left!
          </p>
        )}
      </div>

      {/* CTA Footer */}
      <div className="px-5 pb-5">
        {isOutOfStock ? (
          <div className="w-full py-2.5 text-center text-sm font-bold text-gray-400 bg-gray-50 border border-gray-200 rounded-xl">
            Out of Stock
          </div>
        ) : cartQty > 0 ? (
          <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl p-1">
            <button 
              onClick={() => onRemoveFromCart(_id)}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-white shadow-sm text-gray-700 hover:text-[#E03C31] hover:bg-red-50 transition-all border border-gray-100"
            >
              <Minus size={16} />
            </button>
            <span className="font-black text-gray-900 text-base w-8 text-center">{cartQty}</span>
            <button 
              onClick={() => onAddToCart(_id)}
              disabled={maxReached}
              className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#E03C31] shadow-sm text-white hover:bg-[#c0392b] transition-all disabled:opacity-40 disabled:cursor-not-allowed"
            >
              <Plus size={16} />
            </button>
          </div>
        ) : (
          <button 
            onClick={() => onAddToCart(_id)}
            className="w-full py-2.5 text-sm font-bold text-[#E03C31] border-2 border-[#E03C31] rounded-xl hover:bg-[#E03C31] hover:text-white transition-all duration-200 active:scale-95"
          >
            + Add to Cart
          </button>
        )}
      </div>
    </div>
  );
}