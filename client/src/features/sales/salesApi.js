import api from '../../shared/services/apiClient';

export async function fetchSales(params = {}) {
  const response = await api.get('/sales', { params });
  return response.data;
}

export async function fetchSale(id) {
  const response = await api.get(`/sales/${id}`);
  return response.data.data.sale;
}

export async function createSale(payload) {
  const response = await api.post('/sales', payload);
  return response.data.data.sale;
}

export async function updateSale(id, payload) {
  const response = await api.patch(`/sales/${id}`, payload);
  return response.data.data.sale;
}

export async function completeSale(id) {
  const response = await api.post(`/sales/${id}/complete`);
  return response.data.data.sale;
}

export async function recordSalePayment(id, payload) {
  const response = await api.post(`/sales/${id}/payments`, payload);
  return response.data.data.sale;
}

export async function cancelSale(id, reason) {
  const response = await api.post(`/sales/${id}/cancel`, { reason });
  return response.data.data.sale;
}
