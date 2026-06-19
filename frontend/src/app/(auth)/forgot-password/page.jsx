'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import Input from '../../../components/ui/Input';
import Button from '../../../components/ui/Button';
import api from '../../../lib/api';
import { KeyRound, ArrowLeft, CheckCircle } from 'lucide-react';

export default function ForgotPasswordPage() {
  const [email, setEmail]       = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sent, setSent]         = useState(false);
  const [error, setError]       = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError('');
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
    } catch {
      setError('Something went wrong. Please try again later.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="w-full max-w-md mx-auto animate-fade-in">
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-gradient-to-br from-orange-50 to-red-50 border border-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner">
          <KeyRound size={30} className="text-[#E03C31]" />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900">Forgot your password?</h2>
        <p className="text-sm text-gray-500 mt-1.5">No worries — we&apos;ll send you a reset link.</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        {sent ? (
          <div className="text-center py-4">
            <div className="w-16 h-16 bg-emerald-50 border border-emerald-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={32} className="text-emerald-600" />
            </div>
            <h3 className="text-lg font-extrabold text-gray-900 mb-2">Email sent!</h3>
            <p className="text-sm text-gray-500 font-medium mb-6">
              If an account with <span className="font-bold text-gray-800">{email}</span> exists, a reset link has been sent.
              Check your inbox and spam folder.
            </p>
            <Link href="/login">
              <button className="w-full py-3 bg-gradient-to-r from-[#E03C31] to-[#e8431a] text-white font-bold rounded-xl hover:opacity-90 transition-opacity">
                Back to Login
              </button>
            </Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100 font-medium">
                ⚠️ {error}
              </div>
            )}

            <Input
              label="Email Address"
              type="email"
              placeholder="your@email.com"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
            />

            <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
              Send Reset Link
            </Button>

            <div className="text-center pt-2">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-gray-500 hover:text-[#E03C31] transition-colors"
              >
                <ArrowLeft size={15} /> Back to Login
              </Link>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}