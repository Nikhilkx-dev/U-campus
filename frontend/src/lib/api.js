// src/lib/api.js
import axios from 'axios';

// ── Axios instance ─────────────────────────────────────────────────────────
const axiosInstance = axios.create({
  // Use relative path to hit Next.js rewrites, avoiding ALL CORS & SameSite issues
  baseURL: '/api',
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true, // Send cookies with every request
});

// Unwrap axios response so callers get data directly (no .data needed)
const get  = (url, config)         => axiosInstance.get(url, config).then((r) => r.data);
const post = (url, body, config)   => axiosInstance.post(url, body, config).then((r) => r.data);
const patch= (url, body, config)   => axiosInstance.patch(url, body, config).then((r) => r.data);
const del  = (url, config)         => axiosInstance.delete(url, config).then((r) => r.data);

// ── Named structured export (used by all pages) ────────────────────────────
export const api = {
  auth: {
    login:          (body) => post('/auth/login',            body),
    register:       (body) => post('/auth/register',         body),
    sendOtp:        (body) => post('/auth/send-otp',         body),
    verifyOtp:      (body) => post('/auth/verify-otp',       body),
    forgotPassword: (body) => post('/auth/forgot-password',  body),
    resetPassword:  (body) => post('/auth/reset-password',   body),
    refreshToken:   (body) => post('/auth/refresh-token',    body),
    logout:         ()     => post('/auth/logout'),
    getMe:          ()     => get('/auth/me'),
    updateMe:       (body) => patch('/auth/me',              body),
    changePassword: (body) => patch('/auth/change-password', body),
  },

  vendors: {
    getAll:         ()                       => get('/vendors'),
    getOne:         (outletId)               => get(`/vendors/${outletId}`),
    getMenu:        (outletId)               => get(`/vendors/${outletId}/menu`),
    create:         (body)                   => post('/vendors',                        body),
    update:         (outletId, body)         => patch(`/vendors/${outletId}`,           body),
    toggle:         (outletId)               => patch(`/vendors/${outletId}/toggle-status`),
    addMenuItem:    (outletId, body)         => post(`/vendors/${outletId}/menu`,       body),
    updateMenuItem: (outletId, itemId, body) => patch(`/vendors/${outletId}/menu/${itemId}`, body),
    deleteMenuItem: (outletId, itemId)       => del(`/vendors/${outletId}/menu/${itemId}`),
  },

  orders: {
    place:           (body)           => post('/orders',                              body),
    getMyOrders:     (params = {})    => get(`/orders/my?${new URLSearchParams(params)}`),
    getAll:          (params = {})    => get(`/orders?${new URLSearchParams(params)}`),
    getVendorOrders: (outletId, params = {}) =>
                                         get(`/orders/vendor/${outletId}?${new URLSearchParams(params)}`),
    getReceipt:      (orderId)        => get(`/orders/${encodeURIComponent(orderId)}/receipt`),
    getStats:        ()               => get('/orders/stats'),
    cancel:          (orderId, body)  => patch(`/orders/${encodeURIComponent(orderId)}/cancel`,           body),
    triggerPayment:  (orderId)        => post(`/orders/${encodeURIComponent(orderId)}/trigger-payment`),
    confirmPayment:  (orderId, body)  => patch(`/orders/${encodeURIComponent(orderId)}/confirm-payment`,  body),
    updateStatus:    (orderId, body)  => patch(`/orders/${encodeURIComponent(orderId)}/status`,           body),
    cashReceived:    (orderId)        => patch(`/orders/${encodeURIComponent(orderId)}/cash-received`),
    refund:          (orderId)        => patch(`/admin/orders/${encodeURIComponent(orderId)}/refund`),
    flag:            (orderId, body)  => patch(`/admin/orders/${encodeURIComponent(orderId)}/flag`,       body),
    streamStatus:    (orderId)        => {
      return new EventSource(
        `/api/orders/${encodeURIComponent(orderId)}/stream`,
        { withCredentials: true }
      );
    },
  },

  analytics: {
    admin:  (params = {})            => get(`/analytics/admin?${new URLSearchParams(params)}`),
    vendor: (outletId, params = {})  => get(`/analytics/vendor/${outletId}?${new URLSearchParams(params)}`),
  },

  admin: {
    getUsers:     (params = {}) => get(`/admin/users?${new URLSearchParams(params)}`),
    toggleUser:   (id)          => patch(`/admin/users/${id}/toggle`),
    deleteUser:   (id)          => del(`/admin/users/${id}`),
    seed:         ()            => post('/admin/seed'),
    verifyVendor: (outletId)    => get(`/admin/verify-vendor/${outletId}`),
  },

  health: () => get('/health'),

  payment: {
    createOrder: (orderId)    => post(`/payment/${encodeURIComponent(orderId)}/create`),
    verify:      (body)       => post('/payment/verify', body),
    getStatus:   (orderId)    => get(`/payment/${encodeURIComponent(orderId)}/status`),
    refund:      (orderId, body) => post(`/payment/${encodeURIComponent(orderId)}/refund`, body),
  },
};

// ── Default export kept for any legacy api.get() calls ─────────────────────
export default axiosInstance;