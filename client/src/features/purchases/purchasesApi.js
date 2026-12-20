import api from '../../shared/services/apiClient';

export async function fetchPurchases(params = {}) {
  const response = await api.get('/purchases', { params });
  return response.data;
}

export async function fetchPurchase(id) {
  const response = await api.get(`/purchases/${id}`);
  return response.data.data.purchase;
}

export async function createPurchase(payload) {
  const response = await api.post('/purchases', payload);
  return response.data.data.purchase;
}

export async function updatePurchase(id, payload) {
  const response = await api.patch(`/purchases/${id}`, payload);
  return response.data.data.purchase;
}

export async function receivePurchase(id) {
  const response = await api.post(`/purchases/${id}/receive`);
  return response.data.data.purchase;
}

export async function recordPurchasePayment(id, payload) {
  const response = await api.post(`/purchases/${id}/payments`, payload);
  return response.data.data.purchase;
}

export async function cancelPurchase(id, reason) {
  const response = await api.post(`/purchases/${id}/cancel`, { reason });
  return response.data.data.purchase;
}
