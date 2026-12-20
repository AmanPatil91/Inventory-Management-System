import api from '../../shared/services/apiClient';

export async function fetchCategories(params = {}) {
  const response = await api.get('/categories', { params });
  return response.data;
}

export async function fetchCategory(id) {
  const response = await api.get(`/categories/${id}`);
  return response.data.data.category;
}

export async function createCategory(payload) {
  const response = await api.post('/categories', payload);
  return response.data.data.category;
}

export async function updateCategory(id, payload) {
  const response = await api.patch(`/categories/${id}`, payload);
  return response.data.data.category;
}

export async function deleteCategory(id) {
  const response = await api.delete(`/categories/${id}`);
  return response.data;
}
