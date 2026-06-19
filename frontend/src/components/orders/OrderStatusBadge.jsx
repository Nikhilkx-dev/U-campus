import React from 'react';
import Badge from '../ui/Badge';

export default function OrderStatusBadge({ status, type = 'order' }) {
  if (type === 'payment') {
    const paymentStyles = {
      'SUCCESS': { variant: 'success', label: 'Paid' },
      'PENDING': { variant: 'warning', label: 'Payment Pending' },
      'FAILED': { variant: 'danger', label: 'Failed' },
      'REFUND_PENDING': { variant: 'warning', label: 'Refund Pending' },
      'REFUNDED': { variant: 'default', label: 'Refunded' }
    };
    const config = paymentStyles[status] || { variant: 'default', label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  }

  // Order Statuses
  const orderStyles = {
    'Payment Pending': { variant: 'warning', icon: '⏳' },
    'Preparing': { variant: 'brand', icon: '🍳' },
    'Ready': { variant: 'success', icon: '✅' },
    'Picked Up': { variant: 'default', icon: '🛍️' },
    'Cancelled': { variant: 'danger', icon: '❌' }
  };

  const config = orderStyles[status] || { variant: 'default', icon: '•' };

  return (
    <Badge variant={config.variant} className="flex items-center gap-1.5 px-3 py-1 text-sm">
      <span aria-hidden="true">{config.icon}</span>
      {status}
    </Badge>
  );
}