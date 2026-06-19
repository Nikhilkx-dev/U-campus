'use client';
import React, { useState, useEffect } from 'react';
import api from '../../../../lib/api';
import UsersTable from '../../../../components/admin/UsersTable';
import Spinner from '../../../../components/ui/Spinner';

export default function AdminUsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/admin/users');
      // Handle potential pagination or direct array from backend
      const usersData = response.data?.data?.users || response.data?.users || response.data?.data || [];
      setUsers(usersData);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers();
  }, []);

  const handleToggleActive = async (userId) => {
    try {
      await api.patch(`/admin/users/${userId}/toggle`);
      fetchUsers(); // Refresh list
    } catch (err) {
      alert('Failed to toggle user status.');
    }
  };

  const handleDelete = async (userId) => {
    try {
      await api.delete(`/admin/users/${userId}`);
      fetchUsers(); // Refresh list
    } catch (err) {
      alert('Failed to delete user.');
    }
  };

  if (loading) return <div className="p-20"><Spinner size="lg" /></div>;

  return (
    <div className="p-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Manage Users</h1>
        <p className="text-gray-500">View and manage all students and vendors on UCampus.</p>
      </div>
      <UsersTable 
        users={users} 
        onToggleActive={handleToggleActive} 
        onDelete={handleDelete} 
      />
    </div>
  );
}