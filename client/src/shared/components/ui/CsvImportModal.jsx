import React, { useEffect, useRef, useState } from 'react';
import { Upload, Download, CheckCircle2, AlertTriangle, X, Loader2 } from 'lucide-react';
import api from '../../services/apiClient';
import { Button } from './uiComponents';

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function CsvImportModal({ module, label, open, onClose, onImported }) {
  const fileInputRef = useRef(null);
  const [dragging, setDragging] = useState(false);
  const [filename, setFilename] = useState('');
  const [csvContent, setCsvContent] = useState('');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const reset = () => {
    setFilename('');
    setCsvContent('');
    setPreview(null);
    setResult(null);
    setError('');
    setLoading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    reset();
    onClose?.();
  };

  if (!open) return null;

  const handleDownloadTemplate = async () => {
    setError('');
    try {
      const res = await api.get(`/imports/templates/${module}`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${module}-template.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      setError('Failed to download sample CSV template.');
    }
  };

  const runPreview = async (name, content) => {
    setLoading(true);
    setError('');
    setPreview(null);
    setResult(null);
    try {
      const res = await api.post(`/imports/${module}/preview`, { filename: name, csvContent: content });
      setPreview(res.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to validate CSV file.');
    } finally {
      setLoading(false);
    }
  };

  const processFile = (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv') && file.type !== 'text/csv') {
      setError('Please upload a valid .csv file.');
      return;
    }
    if (file.size === 0) {
      setError('The selected CSV file is empty.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('CSV file exceeds the 5 MB limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '');
      setFilename(file.name);
      setCsvContent(text);
      runPreview(file.name, text);
    };
    reader.onerror = () => setError('Could not read the selected file.');
    reader.readAsText(file);
  };

  const handleConfirmImport = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.post(`/imports/${module}/commit`, { filename, csvContent });
      setResult(res.data.data);
      setPreview(null);
      onImported?.(res.data.data);
    } catch (err) {
      setError(err?.response?.data?.message || 'CSV import failed.');
    } finally {
      setLoading(false);
    }
  };

  const isTransactional = module === 'purchases' || module === 'sales';
  const canCommit = preview && preview.validCount > 0 && (!isTransactional || preview.failedCount === 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4 print:hidden"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="csv-import-title"
        className="w-full max-w-3xl rounded-xl border border-neutral-200 bg-white p-6 shadow-xl space-y-5 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-neutral-200 pb-3">
          <div>
            <h2 id="csv-import-title" className="text-lg font-semibold text-neutral-900">
              Import {label || module} (CSV)
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              {isTransactional
                ? 'Imported documents are created as drafts and will NOT change inventory until received/completed.'
                : 'Existing records are preserved and never overwritten silently.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close import modal"
            className="p-1 rounded-md text-neutral-500 hover:bg-neutral-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button size="sm" variant="secondary" onClick={handleDownloadTemplate} className="inline-flex items-center gap-1.5">
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Sample Template
          </Button>
          {filename && (
            <button type="button" onClick={reset} className="text-xs text-primary-700 hover:underline">
              Choose another file
            </button>
          )}
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
            {error}
          </div>
        )}

        {!preview && !result && (
          <div
            onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              processFile(e.dataTransfer.files?.[0]);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-xl border-2 border-dashed p-10 text-center transition-colors ${
              dragging ? 'border-primary-500 bg-primary-50' : 'border-neutral-300 hover:border-primary-500'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => processFile(e.target.files?.[0])}
            />
            <Upload className="h-8 w-8 mx-auto text-neutral-400 mb-2" aria-hidden="true" />
            <p className="text-sm font-medium text-neutral-800">
              Drag &amp; drop a CSV file here, or click to browse
            </p>
            <p className="text-xs text-neutral-500 mt-1">Maximum file size: 5 MB · Up to 5,000 rows</p>
          </div>
        )}

        {loading && (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-neutral-600">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            Processing CSV...
          </div>
        )}

        {preview && !loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-3">
                <p className="text-xs text-neutral-500">Total Rows</p>
                <p className="text-lg font-bold text-neutral-900">{preview.totalRows}</p>
              </div>
              <div className="rounded-lg bg-success-50 border border-success-500/30 p-3">
                <p className="text-xs text-success-600">Valid Rows</p>
                <p className="text-lg font-bold text-success-600">{preview.validCount}</p>
              </div>
              <div className="rounded-lg bg-error-50 border border-error-200 p-3">
                <p className="text-xs text-error-600">Failed Rows</p>
                <p className="text-lg font-bold text-error-600">{preview.failedCount}</p>
              </div>
              <div className="rounded-lg bg-primary-50 border border-primary-100 p-3">
                <p className="text-xs text-primary-700">Records to Create</p>
                <p className="text-lg font-bold text-primary-700">{preview.documentsToCreate}</p>
              </div>
            </div>

            {preview.errors?.length > 0 && (
              <div className="rounded-lg border border-error-200 bg-error-50 p-3 space-y-1 max-h-40 overflow-y-auto">
                <p className="text-xs font-semibold text-error-600 flex items-center gap-1.5">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Validation Errors ({preview.errors.length})
                </p>
                {preview.errors.map((err, i) => (
                  <p key={i} className="text-xs text-error-600">
                    Row {err.row}: {err.message}
                  </p>
                ))}
              </div>
            )}

            {preview.previewRows?.length > 0 && (
              <div className="overflow-x-auto border border-neutral-200 rounded-lg max-h-56">
                <table className="w-full text-xs text-left">
                  <thead className="bg-neutral-50 border-b border-neutral-200">
                    <tr>
                      {Object.keys(preview.previewRows[0]).map((col) => (
                        <th key={col} className="py-2 px-2.5 font-medium text-neutral-600">{col}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {preview.previewRows.slice(0, 15).map((r, i) => (
                      <tr key={i}>
                        {Object.values(r).map((val, j) => (
                          <td key={j} className="py-1.5 px-2.5 text-neutral-700">{String(val ?? '')}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <Button variant="secondary" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleConfirmImport} disabled={!canCommit}>
                Confirm Import ({preview.documentsToCreate})
              </Button>
            </div>
          </div>
        )}

        {result && !loading && (
          <div className="space-y-4">
            <div className="rounded-lg border border-success-500/30 bg-success-50 p-4 flex items-start gap-3">
              <CheckCircle2 className="h-5 w-5 text-success-600 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="text-sm text-success-600">
                <p className="font-semibold">Import Complete ({result.status})</p>
                <p className="mt-1">
                  Created <strong>{result.documentsCreated}</strong> record(s) from{' '}
                  <strong>{result.totalRows}</strong> row(s). Successful: {result.successCount} · Failed: {result.failedCount}.
                </p>
              </div>
            </div>
            <div className="flex justify-end">
              <Button onClick={handleClose}>Done</Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
