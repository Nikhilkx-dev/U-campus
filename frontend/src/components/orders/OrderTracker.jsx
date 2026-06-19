import React from 'react';

export default function OrderTracker({ currentStatus }) {
  const steps = [
    { label: 'Payment Pending', icon: '💳' },
    { label: 'Preparing', icon: '🍳' },
    { label: 'Ready', icon: '✅' },
    { label: 'Picked Up', icon: '🛍️' }
  ];

  const getStepIndex = (status) => steps.findIndex(s => s.label === status);
  const currentIndex = getStepIndex(currentStatus);
  const isCancelled = currentStatus === 'Cancelled';

  if (isCancelled) {
    return (
      <div className="p-6 bg-red-50 rounded-xl border border-red-100 text-center">
        <span className="text-4xl mb-2 block">❌</span>
        <h3 className="text-lg font-bold text-red-800">Order Cancelled</h3>
        <p className="text-sm text-red-600 mt-1">This order has been cancelled and will be refunded if paid.</p>
      </div>
    );
  }

  return (
    <div className="py-8 px-4 sm:px-8 bg-white rounded-xl border border-gray-100 shadow-sm">
      <div className="relative flex justify-between items-center max-w-2xl mx-auto">
        {/* Background Line */}
        <div className="absolute left-0 top-1/2 -translate-y-1/2 w-full h-1 bg-gray-100 rounded" />
        
        {/* Active Progress Line */}
        <div 
          className="absolute left-0 top-1/2 -translate-y-1/2 h-1 bg-[#E03C31] rounded transition-all duration-500 ease-in-out"
          style={{ width: `${(Math.max(0, currentIndex) / (steps.length - 1)) * 100}%` }}
        />

        {steps.map((step, index) => {
          const isCompleted = index <= currentIndex;
          const isActive = index === currentIndex;

          return (
            <div key={step.label} className="relative z-10 flex flex-col items-center gap-3">
              <div 
                className={`w-12 h-12 rounded-full flex items-center justify-center text-xl transition-all duration-300 border-4
                  ${isCompleted 
                    ? 'bg-[#E03C31] border-red-100 text-white shadow-md' 
                    : 'bg-white border-gray-100 text-gray-400'
                  }
                  ${isActive ? 'scale-110 ring-4 ring-red-50' : ''}
                `}
              >
                {step.icon}
              </div>
              <span className={`text-sm font-bold text-center absolute -bottom-8 w-32 left-1/2 -translate-x-1/2
                ${isActive ? 'text-[#E03C31]' : isCompleted ? 'text-gray-900' : 'text-gray-400'}
              `}>
                {step.label}
              </span>
            </div>
          );
        })}
      </div>
      {/* Spacer to account for absolute positioned labels */}
      <div className="h-8" /> 
    </div>
  );
}