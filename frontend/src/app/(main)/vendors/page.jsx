'use client';
import React, { useState, useEffect } from 'react';
import VendorGrid from '@/components/vendors/VendorGrid';
import { api } from '@/lib/api';

export default function VendorsPage() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchVendors = async () => {
      try {
        const data = await api.vendors.getAll();
        setVendors(data.vendors || []);
      } catch (error) {
        console.error('Failed to fetch vendors:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchVendors();
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-8 rounded-2xl border border-gray-100 shadow-sm">
        <h1 className="text-3xl font-extrabold text-gray-900">All Campus Outlets</h1>
        <p className="text-gray-500 mt-2">Explore all available food options on campus.</p>
      </div>
      
      <VendorGrid vendors={vendors} isLoading={loading} />
    </div>
  );
}