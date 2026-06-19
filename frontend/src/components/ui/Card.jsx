import React from 'react';

export default function Card({ 
  children, 
  className = '', 
  onClick, 
  hoverable = false 
}) {
  const baseStyle = "bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden";
  const hoverStyle = hoverable ? "transition-transform hover:-translate-y-1 hover:shadow-md cursor-pointer" : "";

  return (
    <div 
      className={`${baseStyle} ${hoverStyle} ${className}`}
      onClick={onClick}
    >
      {children}
    </div>
  );
}

// Optional subcomponents for structured card layouts
Card.Header = ({ children, className = '' }) => (
  <div className={`px-5 py-4 border-b border-gray-50 ${className}`}>
    {children}
  </div>
);

Card.Body = ({ children, className = '' }) => (
  <div className={`p-5 ${className}`}>
    {children}
  </div>
);

Card.Footer = ({ children, className = '' }) => (
  <div className={`px-5 py-4 bg-gray-50/50 border-t border-gray-50 ${className}`}>
    {children}
  </div>
);