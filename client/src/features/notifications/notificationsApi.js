import api from '../../shared/services/apiClient';

export async function fetchNotifications(params = {}) {
  const response = await api.get('/notifications', { params });
  return response.data.data;
}

export async function syncNotifications() {
  const response = await api.post('/notifications/sync');
  return response.data.data;
}

export async function markNotificationRead(id) {
  const response = await api.patch(`/notifications/${id}/read`);
  return response.data.data;
}

export async function markAllNotificationsRead() {
  const response = await api.patch('/notifications/read-all');
  return response.data;
}
