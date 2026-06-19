import React from 'react';
import Link from 'next/link';

export default function Footer() {
  const year = new Date().getFullYear();

  return (
    <footer className="bg-white border-t border-gray-100 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 items-start">
          
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#E03C31] to-[#ff6b52] flex items-center justify-center text-white font-black text-xl shadow-md shadow-red-100">
                U
              </div>
              <span className="font-extrabold text-xl tracking-tight text-gray-900">UCampus</span>
            </div>
            <p className="text-sm text-gray-500 font-medium leading-relaxed max-w-xs">
              The easiest way to order food from any outlet on Chitkara University campus.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider mb-4">Quick Links</h4>
            <ul className="space-y-2">
              {[
                { href: '/', label: 'Home' },
                { href: '/vendors', label: 'All Outlets' },
                { href: '/orders', label: 'My Orders' },
                { href: '/login', label: 'Sign In' },
              ].map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} className="text-sm text-gray-500 font-medium hover:text-[#E03C31] transition-colors">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Contact / Campus info */}
          <div>
            <h4 className="text-sm font-extrabold text-gray-900 uppercase tracking-wider mb-4">Campus</h4>
            <p className="text-sm text-gray-500 font-medium leading-relaxed">
              Chitkara University Punjab<br />
              Rajpura, Punjab, India
            </p>
            <div className="flex gap-3 mt-4">
              <span className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-full text-xs font-bold text-gray-600">🍔 Food</span>
              <span className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-full text-xs font-bold text-gray-600">⚡ Fast</span>
              <span className="px-3 py-1 bg-gray-50 border border-gray-100 rounded-full text-xs font-bold text-gray-600">🎓 Campus</span>
            </div>
          </div>
        </div>

        {/* Bottom bar */}
        <div className="mt-10 pt-6 border-t border-gray-50 flex flex-col sm:flex-row justify-between items-center gap-3 text-xs text-gray-400 font-medium">
          <span>© {year} UCampus. All rights reserved.</span>
          <span>Proudly serving Chitkara University 🎓</span>
        </div>
      </div>
    </footer>
  );
}