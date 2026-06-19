import React from 'react';
import Badge from '../ui/Badge';
import Button from '../ui/Button';

export default function UsersTable({ users, onToggleActive, onDelete }) {
  if (!users || users.length === 0) {
    return <div className="p-8 text-center text-gray-500 bg-white rounded-xl border border-gray-100">No users found.</div>;
  }

  return (
    <div className="overflow-x-auto bg-white rounded-xl border border-gray-100 shadow-sm">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="bg-gray-50 border-b border-gray-100 text-xs font-bold text-gray-500 uppercase tracking-wider">
            <th className="px-6 py-4">User</th>
            <th className="px-6 py-4">Role</th>
            <th className="px-6 py-4">Status</th>
            <th className="px-6 py-4">Joined</th>
            <th className="px-6 py-4 text-right">Actions</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-50">
          {users.map((user) => (
            <tr key={user._id} className="hover:bg-gray-50/50 transition-colors">
              <td className="px-6 py-4">
                <p className="font-bold text-gray-900">{user.name}</p>
                <p className="text-sm text-gray-500">{user.email}</p>
              </td>
              <td className="px-6 py-4">
                <Badge variant={user.role === 'admin' ? 'danger' : user.role === 'vendor' ? 'brand' : 'default'}>
                  {user.role}
                </Badge>
              </td>
              <td className="px-6 py-4">
                <Badge variant={user.isActive ? 'success' : 'warning'}>
                  {user.isActive ? 'Active' : 'Disabled'}
                </Badge>
              </td>
              <td className="px-6 py-4 text-sm text-gray-500">
                {new Date(user.createdAt).toLocaleDateString()}
              </td>
              <td className="px-6 py-4 text-right flex justify-end gap-2">
                {user.role !== 'admin' && (
                  <>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      onClick={() => onToggleActive(user._id)}
                    >
                      {user.isActive ? 'Disable' : 'Enable'}
                    </Button>
                    <Button 
                      size="sm" 
                      variant="ghost" 
                      className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      onClick={() => {
                        if (window.confirm('Are you sure you want to delete this user?')) {
                          onDelete(user._id);
                        }
                      }}
                    >
                      Delete
                    </Button>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}