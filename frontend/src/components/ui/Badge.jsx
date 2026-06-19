import React from 'react';

export default function Badge({ 
  children, 
  variant = 'default', 
  className = '' 
}) {
  const variants = {
    default: "bg-gray-100 text-gray-800",
    success: "bg-green-100 text-green-800",
    warning: "bg-orange-100 text-orange-800",
    danger: "bg-red-100 text-red-800",
    brand: "bg-red-50 text-[#E03C31] border border-red-100",
    veg: "bg-green-50 text-green-700 border border-green-200", // Specific to food
    nonveg: "bg-red-50 text-red-700 border border-red-200" // Specific to food
  };

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold uppercase tracking-wide ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
}