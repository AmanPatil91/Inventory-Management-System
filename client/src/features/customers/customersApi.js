import api from '../../shared/services/apiClient';

export async function fetchCustomers(params = {}) {
  const response = await api.get('/customers', { params });
  return response.data;
}

export async function fetchCustomer(id) {
  const response = await api.get(`/customers/${id}`);
  return response.data.data;
}

export async function createCustomer(payload) {
  const response = await api.post('/customers', payload);
  return response.data.data.customer;
}

export async function updateCustomer(id, payload) {
  const response = await api.patch(`/customers/${id}`, payload);
  return response.data.data.customer;
}

export async function updateCustomerStatus(id, isActive) {
  const response = await api.patch(`/customers/${id}/status`, { isActive });
  return response.data.data.customer;
}

export async function deleteCustomer(id) {
  const response = await api.delete(`/customers/${id}`);
  return response.data;
}
