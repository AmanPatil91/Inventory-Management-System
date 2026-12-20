import api from '../../shared/services/apiClient';

export async function fetchInventorySummary() {
  const response = await api.get('/inventory/summary');
  return response.data.data.summary;
}

export async function fetchStockList(params = {}) {
  const response = await api.get('/inventory/stock', { params });
  return response.data;
}

export async function fetchLowStockAlerts(params = {}) {
  const response = await api.get('/inventory/alerts', { params });
  return response.data;
}

export async function fetchProductStock(productId) {
  const response = await api.get(`/inventory/products/${productId}`);
  return response.data.data;
}

export async function fetchStockMovements(params = {}) {
  const response = await api.get('/inventory/movements', { params });
  return response.data;
}

export async function recordOpeningStock(payload) {
  const response = await api.post('/inventory/opening-stock', payload);
  return response.data;
}

export async function adjustStock(payload) {
  const response = await api.post('/inventory/adjust', payload);
  return response.data;
}

export async function reverseStockMovement(movementId, reason) {
  const response = await api.post(`/inventory/movements/${movementId}/reverse`, { reason });
  return response.data;
}
