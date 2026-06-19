'use client';
import React, { useState, useEffect, useRef } from 'react';
import Button from '../ui/Button';
import { Mail, RefreshCw } from 'lucide-react';

export default function OTPForm({ email, onVerify, onResend, isLoading, serverError }) {
  const [otp, setOtp]         = useState(['', '', '', '', '', '']);
  const [timeLeft, setTimeLeft] = useState(30);
  const inputRefs = useRef([]);

  useEffect(() => {
    if (timeLeft > 0) {
      const timer = setTimeout(() => setTimeLeft(t => t - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [timeLeft]);

  const handleChange = (index, value) => {
    if (isNaN(value)) return;
    const newOtp = [...otp];
    if (value.length > 1) {
      const pasted = value.slice(0, 6).split('');
      pasted.forEach((d, i) => { newOtp[i] = d; });
      setOtp(newOtp);
      inputRefs.current[Math.min(pasted.length, 5)]?.focus();
      return;
    }
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) inputRefs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const code = otp.join('');
    if (code.length === 6) onVerify(code);
  };

  const handleResend = () => {
    setOtp(['', '', '', '', '', '']);
    setTimeLeft(30);
    onResend();
    inputRefs.current[0]?.focus();
  };

  const otpComplete = otp.join('').length === 6;

  return (
    <div className="w-full max-w-md mx-auto animate-fade-in">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="w-16 h-16 bg-gradient-to-br from-orange-50 to-red-50 border border-orange-100 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-inner">
          <Mail size={32} className="text-[#E03C31]" />
        </div>
        <h2 className="text-2xl font-extrabold text-gray-900">Check your inbox</h2>
        <p className="text-sm text-gray-500 mt-2 max-w-xs mx-auto">
          We&apos;ve sent a 6-digit verification code to{' '}
          <span className="font-bold text-gray-800 break-all">{email}</span>
        </p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8">
        <form onSubmit={handleSubmit} className="space-y-6">
          {serverError && (
            <div className="flex items-center gap-2 p-3 bg-red-50 text-red-700 text-sm rounded-xl border border-red-100 font-medium text-center justify-center">
              ⚠️ {serverError}
            </div>
          )}

          {/* OTP input boxes */}
          <div>
            <label className="block text-sm font-bold text-gray-700 mb-3 text-center">Enter 6-digit code</label>
            <div className="flex justify-center gap-3">
              {otp.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => (inputRefs.current[index] = el)}
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  disabled={isLoading}
                  className={`w-12 h-14 text-center text-2xl font-black rounded-xl border-2 transition-all outline-none
                    ${digit 
                      ? 'border-[#E03C31] bg-red-50 text-[#E03C31]' 
                      : 'border-gray-200 bg-gray-50 text-gray-900 focus:border-[#E03C31] focus:bg-white focus:ring-4 focus:ring-[#E03C31]/10'}
                  `}
                />
              ))}
            </div>
          </div>

          {/* Progress indicator */}
          <div className="flex gap-1.5 justify-center">
            {otp.map((d, i) => (
              <div key={i} className={`h-1 w-8 rounded-full transition-all duration-300 ${d ? 'bg-[#E03C31]' : 'bg-gray-200'}`} />
            ))}
          </div>

          <Button
            type="submit"
            className="w-full"
            isLoading={isLoading}
            disabled={!otpComplete}
          >
            {otpComplete ? 'Verify Account ✓' : `Enter all 6 digits`}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm">
          <span className="text-gray-500 font-medium">Didn&apos;t receive the code? </span>
          {timeLeft > 0 ? (
            <span className="font-semibold text-gray-400 inline-flex items-center gap-1">
              <RefreshCw size={13} /> Resend in {timeLeft}s
            </span>
          ) : (
            <button
              onClick={handleResend}
              disabled={isLoading}
              className="font-bold text-[#E03C31] hover:underline focus:outline-none inline-flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw size={13} /> Resend code
            </button>
          )}
        </div>

        <p className="mt-4 text-center text-xs text-gray-400 font-medium">
          Check your spam folder if you don&apos;t see the email.
        </p>
      </div>
    </div>
  );
}