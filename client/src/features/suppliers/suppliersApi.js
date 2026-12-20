import api from '../../shared/services/apiClient';

export async function fetchSuppliers(params = {}) {
  const response = await api.get('/suppliers', { params });
  return response.data;
}

export async function fetchSupplier(id) {
  const response = await api.get(`/suppliers/${id}`);
  return response.data.data;
}

export async function createSupplier(payload) {
  const response = await api.post('/suppliers', payload);
  return response.data.data.supplier;
}

export async function updateSupplier(id, payload) {
  const response = await api.patch(`/suppliers/${id}`, payload);
  return response.data.data.supplier;
}

export async function updateSupplierStatus(id, isActive) {
  const response = await api.patch(`/suppliers/${id}/status`, { isActive });
  return response.data.data.supplier;
}

export async function deleteSupplier(id) {
  const response = await api.delete(`/suppliers/${id}`);
  return response.data;
}
