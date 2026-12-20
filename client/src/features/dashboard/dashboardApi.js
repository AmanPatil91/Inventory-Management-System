import api from '../../shared/services/apiClient';

export async function fetchDashboard(params = {}) {
  const response = await api.get('/dashboard', { params });
  return response.data.data;
}
