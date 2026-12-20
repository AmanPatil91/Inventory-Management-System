import api from '../../shared/services/apiClient';

export async function fetchProducts(params = {}) {
  const response = await api.get('/products', { params });
  return response.data;
}

export async function fetchProduct(id) {
  const response = await api.get(`/products/${id}`);
  return response.data.data.product;
}

export async function createProduct(payload) {
  const response = await api.post('/products', payload);
  return response.data.data.product;
}

export async function updateProduct(id, payload) {
  const response = await api.patch(`/products/${id}`, payload);
  return response.data.data.product;
}

export async function updateProductStatus(id, isActive) {
  const response = await api.patch(`/products/${id}/status`, { isActive });
  return response.data.data.product;
}

export async function deleteProduct(id) {
  const response = await api.delete(`/products/${id}`);
  return response.data;
}
