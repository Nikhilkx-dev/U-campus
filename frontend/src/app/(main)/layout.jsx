// src/app/(main)/layout.jsx
'use client';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useAuth } from '@/lib/AuthContext';
import { CartProvider } from '@/context/CartContext';
import GlobalCartDrawer from '@/components/vendors/GlobalCartDrawer';

export default function MainLayout({ children }) {
  const { user, logout } = useAuth();

  return (
    <CartProvider>
      {/* Navbar gets the user state from AuthContext */}
      <Navbar user={user} onLogout={logout} />
      
      {/* Global Slide-over Cart */}
      <GlobalCartDrawer />

      {/* The main page content (like the Home page above) renders inside this main tag */}
      <main className="grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
      
      <Footer />
    </CartProvider>
  );
}