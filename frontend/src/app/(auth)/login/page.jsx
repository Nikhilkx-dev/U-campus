// src/app/(auth)/login/page.jsx
'use client';
import React, { useState } from 'react';
import LoginForm from '../../../components/auth/LoginForm';
import { useAuth } from '../../../lib/AuthContext';
import { api } from '../../../lib/api';

export default function LoginPage() {
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState('');
  const { login } = useAuth();

  const handleLogin = async (formData) => {
    setIsLoading(true);
    setServerError('');

    try {
      const response = await api.auth.login(formData);
      login(response.user); 
    } catch (error) {
      setServerError(
        error.response?.data?.message || 
        'Unable to connect to the server. Please try again.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <LoginForm 
      onSubmit={handleLogin} 
      isLoading={isLoading} 
      serverError={serverError} 
    />
  );
}