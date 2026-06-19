import React from 'react';
import VendorCard from './VendorCard';

export default function VendorGrid({ vendors, isLoading }) {
  if (isLoading) {
    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <div key={n} className="h-48 rounded-xl bg-gray-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!vendors || vendors.length === 0) {
    return (
      <div className="text-center py-16 bg-white rounded-xl border border-dashed border-gray-200">
        <span className="text-4xl mb-4 block">🍽️</span>
        <h3 className="text-lg font-bold text-gray-900">No outlets available</h3>
        <p className="text-gray-500 mt-1">Check back later for delicious campus food.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
      {vendors.map((vendor) => (
        <VendorCard key={vendor.outletId} vendor={vendor} />
      ))}
    </div>
  );
}