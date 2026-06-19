'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import { Store, TrendingUp, Users, Zap } from 'lucide-react';

const PERKS = [
  { icon: TrendingUp, text: 'Real-time order tracking dashboard' },
  { icon: Users,      text: 'Reach thousands of campus students' },
  { icon: Zap,        text: 'Instant notifications for every order' },
];

const CATEGORIES = [
  'Fast Food', 'Beverages', 'North Indian', 'South Indian',
  'Chinese', 'Momos', 'Chai & Snacks', 'Desserts',
  'Healthy & Protein', 'Cafe & Bakery',
];

export default function VendorRegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '', email: '', password: '', outletName: '', outletCategory: '',
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      await api.auth.register({ ...formData, role: 'vendor' });
      router.push(`/verify?email=${encodeURIComponent(formData.email)}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to register outlet. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const update = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  return (
    <div className="w-full max-w-xl mx-auto animate-fade-in">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="w-14 h-14 bg-gradient-to-br from-[#E03C31] to-[#ff6b52] rounded-2xl flex items-center justify-center text-white shadow-lg shadow-red-100 mx-auto mb-4">
          <Store size={26} />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900">Partner with UCampus</h2>
        <p className="text-sm text-gray-500 mt-1.5">Register your outlet and start selling today</p>
      </div>

      {/* Perks */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        {PERKS.map(({ icon: Icon, text }) => (
          <div key={text} className="bg-white border border-gray-100 rounded-2xl p-4 text-center shadow-sm">
            <div className="w-9 h-9 bg-orange-50 rounded-xl flex items-center justify-center mx-auto mb-2">
              <Icon size={18} className="text-[#E03C31]" />
            </div>
            <p className="text-xs font-semibold text-gray-600 leading-snug">{text}</p>
          </div>
        ))}
      </div>

      {/* Form card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100 font-medium">
              ⚠️ {error}
            </div>
          )}

          {/* Account Details */}
          <div>
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-4">Account Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Owner Full Name" type="text" required placeholder="Your full name"
                value={formData.name} onChange={update('name')} disabled={isLoading} />
              <Input label="Email Address" type="email" required placeholder="owner@example.com"
                value={formData.email} onChange={update('email')} disabled={isLoading} />
            </div>
            <div className="mt-4">
              <Input label="Password" type="password" required placeholder="Min 8 chars · 1 uppercase · 1 number"
                value={formData.password} onChange={update('password')} disabled={isLoading} />
            </div>
          </div>

          {/* Outlet Details */}
          <div className="border-t border-gray-100 pt-5">
            <h3 className="text-xs font-black text-gray-500 uppercase tracking-widest mb-4">Outlet Details</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input label="Outlet Name" type="text" required placeholder="e.g. Speedy Chow"
                value={formData.outletName} onChange={update('outletName')} disabled={isLoading} />

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-bold text-gray-700">Category</label>
                <select
                  required
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 focus:outline-none focus:border-[#E03C31] focus:ring-2 focus:ring-[#E03C31]/20 transition-all"
                  value={formData.outletCategory}
                  onChange={update('outletCategory')}
                  disabled={isLoading}
                >
                  <option value="" disabled>Select a category</option>
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
            Register Outlet →
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-[#E03C31] hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}