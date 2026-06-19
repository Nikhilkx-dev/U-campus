'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import { api } from '../../../lib/api';
import { CheckCircle } from 'lucide-react';

const PERKS = [
  'Skip the queue — order ahead',
  'Track your order in real-time',
  'All campus outlets in one place',
];

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({ name: '', email: '', password: '' });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      await api.auth.register({ ...formData, role: 'student' });
      router.push(`/verify?email=${encodeURIComponent(formData.email)}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const update = (field) => (e) => setFormData({ ...formData, [field]: e.target.value });

  return (
    <div className="w-full max-w-md mx-auto animate-fade-in">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="w-14 h-14 bg-gradient-to-br from-[#E03C31] to-[#ff6b52] rounded-2xl flex items-center justify-center text-white text-2xl font-black shadow-lg shadow-red-100 mx-auto mb-4">
          U
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900">Create your account</h2>
        <p className="text-sm text-gray-500 mt-1.5">Join thousands of students ordering smarter</p>
      </div>

      {/* Perks */}
      <div className="bg-orange-50 border border-orange-100 rounded-2xl p-4 mb-6">
        <ul className="space-y-2">
          {PERKS.map((perk) => (
            <li key={perk} className="flex items-center gap-2.5 text-sm font-semibold text-orange-800">
              <CheckCircle size={16} className="text-[#E03C31] flex-shrink-0" />
              {perk}
            </li>
          ))}
        </ul>
      </div>

      {/* Form card */}
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100 font-medium">
              <span>⚠️</span> {error}
            </div>
          )}

          <Input
            label="Full Name"
            type="text"
            placeholder="e.g. Nikhil Sahani"
            required
            value={formData.name}
            onChange={update('name')}
            disabled={isLoading}
          />

          <Input
            label="Student Email"
            type="email"
            placeholder="student@chitkara.edu.in"
            required
            value={formData.email}
            onChange={update('email')}
            disabled={isLoading}
          />

          <Input
            label="Password"
            type="password"
            placeholder="Min 8 chars · 1 uppercase · 1 number"
            required
            value={formData.password}
            onChange={update('password')}
            disabled={isLoading}
          />

          <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
            Create Account →
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-gray-500">
          Already have an account?{' '}
          <Link href="/login" className="font-bold text-[#E03C31] hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}