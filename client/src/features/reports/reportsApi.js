import api from '../../shared/services/apiClient';

export async function fetchReport(type, params = {}) {
  const response = await api.get(`/reports/${type}`, { params });
  return response.data.data;
}

export async function exportReportCsv(type, params = {}) {
  const response = await api.get(`/reports/${type}`, {
    params: { ...params, format: 'csv' },
    responseType: 'blob',
  });
  const url = window.URL.createObjectURL(new Blob([response.data], { type: 'text/csv;charset=utf-8;' }));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${type}-report.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
