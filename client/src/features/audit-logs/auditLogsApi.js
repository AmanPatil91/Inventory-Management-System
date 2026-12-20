import api from '../../shared/services/apiClient';

export async function fetchAuditLogs(params = {}) {
  const response = await api.get('/audit-logs', { params });
  return response.data;
}

export async function fetchAuditLog(id) {
  const response = await api.get(`/audit-logs/${id}`);
  return response.data.data.log;
}
