const apiBase = import.meta.env.VITE_API_BASE ?? '';
const TOKEN_KEY = 'manufacturing-erp-token';

let authToken = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_KEY) || '' : '';

function persistToken(token) {
  authToken = token || '';

  if (typeof window !== 'undefined') {
    if (authToken) {
      window.localStorage.setItem(TOKEN_KEY, authToken);
    } else {
      window.localStorage.removeItem(TOKEN_KEY);
    }
  }
}

async function request(path, options = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
      ...(options.headers || {})
    },
    ...options
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));

    if (response.status === 401) {
      persistToken('');
    }

    throw new Error(payload.message || `${response.status} ${response.statusText}`);
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

export const api = {
  getToken: () => authToken,
  clearToken: () => persistToken(''),
  login: async (username, password) => {
    const result = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password })
    });

    persistToken(result.token);
    return result;
  },
  register: async (payload) => {
    const result = await request('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload)
    });

    persistToken(result.token);
    return result;
  },
  getCurrentUser: () => request('/api/auth/me'),
  getAuditLogs: (limit = 30) => request(`/api/audit?limit=${limit}`),
  getAdminUsers: () => request('/api/admin/users'),
  updateAdminUser: (userId, payload) =>
    request(`/api/admin/users/${userId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  getDashboard: () => request('/api/dashboard'),
  getOrders: () => request('/api/orders'),
  createWorkOrder: (payload) =>
    request('/api/orders', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateWorkOrder: (orderNo, payload) =>
    request(`/api/orders/${orderNo}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  updateOrderStatus: (orderNo, status) =>
    request(`/api/orders/${orderNo}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }),
  deleteWorkOrder: (orderNo) =>
    request(`/api/orders/${orderNo}`, {
      method: 'DELETE'
    }),
  resequenceOrders: (orderedIds) =>
    request('/api/schedule/resequence', {
      method: 'POST',
      body: JSON.stringify({ orderedIds })
    }),
  getInventory: () => request('/api/inventory?limit=18'),
  adjustInventory: (sku, payload) =>
    request(`/api/inventory/${sku}/adjust`, {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  getBom: (sku) => request(`/api/boms/${sku}`),
  getShopFloor: () => request('/api/shop-floor'),
  getMrp: () => request('/api/mrp'),
  getRisks: () => request('/api/risks'),
  createRisk: (payload) =>
    request('/api/risks', {
      method: 'POST',
      body: JSON.stringify(payload)
    }),
  updateRisk: (riskId, payload) =>
    request(`/api/risks/${riskId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload)
    }),
  deleteRisk: (riskId) =>
    request(`/api/risks/${riskId}`, {
      method: 'DELETE'
    }),
  getTraining: () => request('/api/training')
};
