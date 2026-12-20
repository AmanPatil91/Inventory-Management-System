import React, { useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import api from '../../services/apiClient';
import { Button } from './uiComponents';

export async function downloadExportFile({ url, filename, params = {} }) {
  const response = await api.get(url, { params, responseType: 'blob' });
  const blobUrl = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = blobUrl;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(blobUrl);
}

export default function ExportButtons({ resource, params = {}, formats = ['csv', 'xlsx', 'pdf'], compact = false }) {
  const [busyFormat, setBusyFormat] = useState(null);
  const [error, setError] = useState('');

  const handleExport = async (format) => {
    setBusyFormat(format);
    setError('');
    try {
      await downloadExportFile({
        url: `/exports/${resource}`,
        filename: `${resource}.${format}`,
        params: { ...params, format },
      });
    } catch {
      setError(`Export (${format.toUpperCase()}) failed`);
    } finally {
      setBusyFormat(null);
    }
  };

  return (
    <div className="inline-flex flex-wrap items-center gap-1.5 print:hidden">
      {formats.map((format) => (
        <Button
          key={format}
          size="sm"
          variant="secondary"
          disabled={Boolean(busyFormat)}
          onClick={() => handleExport(format)}
          className="inline-flex items-center gap-1.5"
        >
          {busyFormat === format ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{compact ? format.toUpperCase() : `Export ${format.toUpperCase()}`}</span>
        </Button>
      ))}
      {error && <span role="alert" className="text-xs text-error-600 ml-1">{error}</span>}
    </div>
  );
}
