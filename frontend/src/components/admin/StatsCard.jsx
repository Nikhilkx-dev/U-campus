import React from 'react';

export default function StatsCard({ title, value, icon: Icon, trend }) {
  return (
    <div className="group bg-white rounded-2xl border border-gray-100 p-6 shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 relative overflow-hidden">
      {/* Background decoration */}
      <div className="absolute -right-6 -top-6 w-24 h-24 bg-gradient-to-br from-orange-50 to-red-50 rounded-full opacity-50 group-hover:scale-150 transition-transform duration-500"></div>
      
      <div className="flex items-start justify-between relative z-10">
        <div>
          <p className="text-sm font-semibold text-gray-500 mb-2 tracking-wide uppercase">{title}</p>
          <h3 className="text-3xl font-extrabold text-gray-900 tracking-tight">{value}</h3>
          
          {trend && (
            <div className={`flex items-center mt-3 text-sm font-medium ${trend.isPositive ? 'text-emerald-600' : 'text-rose-600'}`}>
              <span className={`inline-flex items-center justify-center w-5 h-5 rounded-full mr-1.5 ${trend.isPositive ? 'bg-emerald-100' : 'bg-rose-100'}`}>
                {trend.isPositive ? '↑' : '↓'}
              </span>
              <span>{Math.abs(trend.value)}%</span>
              <span className="text-gray-400 font-normal ml-2">{trend.label}</span>
            </div>
          )}
        </div>
        
        {Icon && (
          <div className="w-14 h-14 bg-gradient-to-br from-orange-100 to-red-50 rounded-2xl flex items-center justify-center text-[#E03C31] shadow-inner group-hover:rotate-6 transition-transform duration-300">
            <Icon size={28} strokeWidth={2.5} />
          </div>
        )}
      </div>
    </div>
  );
}