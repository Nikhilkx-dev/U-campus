import React, { useState } from 'react';
import Link from 'next/link';
import Input from '../ui/Input';
import Button from '../ui/Button';

export default function LoginForm({ onSubmit, isLoading, serverError }) {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [activeTab, setActiveTab] = useState('student'); // 'student', 'vendor', or 'admin'

  const validate = () => {
    const newErrors = {};
    if (!formData.email) newErrors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) newErrors.email = 'Invalid email address';
    if (!formData.password) newErrors.password = 'Password is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (validate()) {
      onSubmit(formData);
    }
  };

  const tabs = [
    { key: 'student', label: 'Student', emoji: '👨‍🎓' },
    { key: 'vendor',  label: 'Vendor',  emoji: '🏪' },
    { key: 'admin',   label: 'Admin',   emoji: '🛡️' },
  ];

  const placeholders = {
    student: 'student@chitkara.edu.in',
    vendor:  'outlet@ucampus.in',
    admin:   'admin@ucampus.in',
  };

  const buttonLabels = {
    student: 'Sign In as Student',
    vendor:  'Sign In as Vendor',
    admin:   'Admin Sign In',
  };

  return (
    <div className="w-full max-w-md mx-auto p-8 bg-white rounded-2xl shadow-sm border border-gray-100">
      <div className="text-center mb-6">
        <h2 className="text-2xl font-extrabold text-gray-900">Welcome back</h2>
        <p className="text-sm text-gray-500 mt-2">Enter your credentials to access your account</p>
      </div>

      {/* Student / Vendor / Admin Toggle Tabs */}
      <div className="flex p-1 mb-8 bg-gray-50 rounded-lg border border-gray-100">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`flex-1 py-2 text-sm font-bold rounded-md transition-all ${
              activeTab === tab.key
                ? tab.key === 'admin'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'bg-white text-brand shadow-sm'
                : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {tab.emoji} {tab.label}
          </button>
        ))}
      </div>

      {/* Admin security notice */}
      {activeTab === 'admin' && (
        <div className="mb-5 flex items-center gap-3 p-3 bg-gray-900 text-gray-300 text-sm rounded-xl border border-gray-700">
          <span className="text-xl">🛡️</span>
          <p>Admin access is restricted to authorized personnel only.</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-5">
        {serverError && (
          <div className="p-3 bg-red-50 text-red-700 text-sm rounded-lg border border-red-100 text-center">
            {serverError}
          </div>
        )}

        <Input
          label="Email Address"
          type="email"
          placeholder={placeholders[activeTab]}
          value={formData.email}
          onChange={(e) => setFormData({ ...formData, email: e.target.value })}
          error={errors.email}
          disabled={isLoading}
        />

        <div className="space-y-1">
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            error={errors.password}
            disabled={isLoading}
          />
          <div className="flex justify-end">
            <Link href="/forgot-password" className="text-sm font-medium text-brand hover:underline">
              Forgot password?
            </Link>
          </div>
        </div>

        <Button
          type="submit"
          className={`w-full mt-2 ${activeTab === 'admin' ? '!bg-gray-900 hover:!bg-gray-800' : ''}`}
          isLoading={isLoading}
        >
          {buttonLabels[activeTab]}
        </Button>
      </form>

      {/* Dynamic footer */}
      <div className="mt-8 pt-6 border-t border-gray-50 text-center text-sm text-gray-600">
        {activeTab === 'student' ? (
          <>
            Don&apos;t have an account?{' '}
            <Link href="/register" className="font-semibold text-brand hover:underline">Sign up</Link>
          </>
        ) : activeTab === 'vendor' ? (
          <>
            Want to partner with us?{' '}
            <Link href="/vendor-register" className="font-semibold text-brand hover:underline">Register your outlet</Link>
          </>
        ) : (
          <span className="text-gray-400">Contact your system administrator for access.</span>
        )}
      </div>
    </div>
  );
}