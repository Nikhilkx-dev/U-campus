'use client';

import React, { useState, useEffect } from 'react';
import { Store, Ban, CheckCircle, Search } from 'lucide-react';
import api from '../../../../lib/api';
import Spinner from '../../../../components/ui/Spinner';

export default function VendorsPage() {
  const [vendors, setVendors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchVendors();
  }, []);

  const fetchVendors = async () => {
    try {
      const response = await api.get('/admin/users?role=vendor&limit=100');
      setVendors(response.data?.users || []);
    } catch (error) {
      console.error('Failed to fetch vendors:', error);
    } finally {
      setLoading(false);
    }
  };

  const toggleVendorStatus = async (vendorId) => {
    try {
      await api.patch(`/admin/users/${vendorId}/toggle`);
      setVendors(vendors.map(v => {
        if (v._id === vendorId) return { ...v, isActive: !v.isActive };
        return v;
      }));
    } catch (error) {
      console.error('Failed to toggle vendor status:', error);
      alert('Failed to update vendor status.');
    }
  };

  const filteredVendors = vendors.filter(v => 
    (v.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
    (v.outletName || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner size="lg" /></div>;

  return (
    <div className="space-y-6 pb-12 max-w-7xl mx-auto animate-fade-in">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Vendor Management</h1>
          <p className="text-gray-500 font-medium mt-1">Monitor platform vendors and toggle access</p>
        </div>
        
        <div className="flex items-center bg-white border border-gray-200 rounded-xl px-4 py-2.5 shadow-sm min-w-[280px] focus-within:border-[#E03C31] focus-within:ring-1 focus-within:ring-[#E03C31] transition-all">
          <Search size={18} className="text-gray-400 mr-3" />
          <input 
            type="text" 
            placeholder="Search vendors..." 
            className="bg-transparent border-none outline-none text-sm w-full font-medium placeholder-gray-400"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-gray-50/80 text-gray-500 border-b border-gray-100 uppercase tracking-wider text-xs">
              <tr>
                <th className="px-6 py-4 font-bold">Vendor Details</th>
                <th className="px-6 py-4 font-bold">Outlet ID</th>
                <th className="px-6 py-4 font-bold">Email</th>
                <th className="px-6 py-4 font-bold text-center">Status</th>
                <th className="px-6 py-4 font-bold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredVendors.map((vendor) => (
                <tr key={vendor._id} className="hover:bg-gray-50/50 transition-colors group">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-orange-50 to-red-50 text-[#E03C31] flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform">
                        <Store size={22} strokeWidth={2.5} />
                      </div>
                      <div>
                        <p className="font-bold text-gray-900 text-base">{vendor.outletName || vendor.name}</p>
                        <p className="text-xs font-medium text-gray-500 mt-0.5">{vendor.outletCategory || 'General'}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold bg-gray-100 text-gray-700 tracking-wide">
                      {vendor.outletId || 'N/A'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-gray-600 font-medium">{vendor.email}</td>
                  <td className="px-6 py-4 text-center">
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold ${
                      vendor.isActive 
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-100' 
                        : 'bg-rose-50 text-rose-700 border border-rose-100'
                    }`}>
                      {vendor.isActive ? <CheckCircle size={14} strokeWidth={3} /> : <Ban size={14} strokeWidth={3} />}
                      {vendor.isActive ? 'ACTIVE' : 'BLOCKED'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <button 
                      onClick={() => toggleVendorStatus(vendor._id)}
                      className={`px-4 py-2 rounded-xl text-sm font-bold transition-all shadow-sm ${
                        vendor.isActive 
                          ? 'bg-white border border-gray-200 text-rose-600 hover:bg-rose-50 hover:border-rose-200' 
                          : 'bg-gray-900 text-white hover:bg-gray-800'
                      }`}
                    >
                      {vendor.isActive ? 'Block Access' : 'Unblock Access'}
                    </button>
                  </td>
                </tr>
              ))}
              {filteredVendors.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-12 text-center">
                    <Store size={48} className="mx-auto text-gray-300 mb-3" />
                    <p className="text-gray-500 font-medium text-base">No vendors found matching your search.</p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
