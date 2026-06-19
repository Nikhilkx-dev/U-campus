'use client';
import React, { useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import OTPForm from '../../../components/auth/OTPForm';
import { api } from '../../../lib/api';
import { useAuth } from '../../../lib/AuthContext';

export default function VerifyPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get('email'); // Expecting URL like /verify?email=user@test.com
  const { login } = useAuth();
  
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Redirect to login if no email was passed in the URL
  useEffect(() => {
    if (!email) router.push('/login');
  }, [email, router]);

  const handleVerify = async (otp) => {
    setIsLoading(true);
    setError('');
    try {
      const res = await api.auth.verifyOtp({ email, otp });
      login(res.user); // Logs them in and redirects!
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid OTP. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleResend = async () => {
    setError('');
    try {
      await api.auth.sendOtp({ email });
      alert("New OTP sent to your email!");
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to resend OTP.');
    }
  };

  if (!email) return null;

  return (
    <OTPForm 
      email={email}
      onVerify={handleVerify}
      onResend={handleResend}
      isLoading={isLoading}
      serverError={error}
    />
  );
}