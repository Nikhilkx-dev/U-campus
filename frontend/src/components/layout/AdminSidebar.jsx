'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, Store, ShoppingCart, Users, Settings, LogOut } from 'lucide-react';
import { useAuth } from '../../lib/AuthContext';

export default function AdminSidebar({ isOpen, setIsOpen }) {
  const pathname = usePathname();
  const { logout } = useAuth();

  const links = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Vendors', href: '/admin/vendors', icon: Store },
    { name: 'Orders', href: '/admin/orders', icon: ShoppingCart },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden transition-opacity"
          onClick={() => setIsOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`
        fixed md:static inset-y-0 left-0 z-50 w-72 bg-gradient-to-b from-gray-900 via-gray-900 to-gray-800 text-gray-300
        transform transition-transform duration-300 ease-in-out flex flex-col shadow-2xl border-r border-gray-800
        ${isOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0
      `}>
        {/* Logo */}
        <div className="flex items-center h-20 px-8 border-b border-white/5">
          <Link href="/admin/dashboard" className="flex items-center gap-4 group">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#E03C31] to-[#ff6b52] flex items-center justify-center font-bold text-xl text-white shadow-lg shadow-red-500/20 group-hover:scale-105 transition-transform duration-300">
              U
            </div>
            <span className="font-extrabold text-2xl tracking-tight text-white group-hover:text-gray-100 transition-colors">
              Admin
            </span>
          </Link>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-4 py-8 space-y-2 overflow-y-auto">
          <p className="px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider mb-4">Main Menu</p>
          {links.map((link) => {
            const isActive = pathname.startsWith(link.href);
            const Icon = link.icon;
            return (
              <Link
                key={link.name}
                href={link.href}
                className={`
                  flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-200 group
                  ${isActive 
                    ? 'bg-gradient-to-r from-[#E03C31]/10 to-transparent text-[#ff6b52] font-semibold border-l-2 border-[#E03C31]' 
                    : 'hover:bg-white/5 hover:text-white'}
                `}
              >
                <Icon size={22} className={isActive ? 'text-[#E03C31]' : 'text-gray-400 group-hover:text-gray-300 transition-colors'} />
                <span>{link.name}</span>
              </Link>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className="p-6 border-t border-white/5 bg-gray-900/50">
          <button
            onClick={logout}
            className="flex items-center gap-4 px-4 py-3 w-full rounded-xl text-gray-400 hover:bg-white/5 hover:text-red-400 transition-all duration-200"
          >
            <LogOut size={22} />
            <span className="font-semibold">Sign out</span>
          </button>
        </div>
      </aside>
    </>
  );
}