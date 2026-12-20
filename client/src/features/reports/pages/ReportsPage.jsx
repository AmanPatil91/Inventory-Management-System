import React, { useCallback, useEffect, useState } from 'react';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import ExportButtons from '../../../shared/components/ui/ExportButtons';
import { formatCurrency } from '../../../shared/utils';
import { exportReportCsv, fetchReport } from '../reportsApi';

const REPORT_OPTIONS = [
  { id: 'sales', label: 'Sales Report' },
  { id: 'purchases', label: 'Purchase Report' },
  { id: 'inventory', label: 'Inventory Report' },
  { id: 'movements', label: 'Stock Movements' },
  { id: 'low-stock', label: 'Low-Stock Report' },
  { id: 'customer-outstanding', label: 'Customer Outstanding' },
  { id: 'supplier-outstanding', label: 'Supplier Outstanding' },
  { id: 'profit-summary', label: 'Profit Summary' },
];

const CURRENCY_KEYS = new Set([
  'grandTotal', 'paidAmount', 'dueAmount', 'unitCost', 'valuation', 'outstanding', 'amount',
]);

export default function ReportsPage() {
  const [reportType, setReportType] = useState('sales');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const buildParams = useCallback(() => {
    const params = { page, limit: 25 };
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    if (paymentStatus !== 'all') params.paymentStatus = paymentStatus;
    if (search.trim()) params.search = search.trim();
    return params;
  }, [page, startDate, endDate, paymentStatus, search]);

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchReport(reportType, buildParams());
      setReport(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to generate report');
    } finally {
      setLoading(false);
    }
  }, [reportType, buildParams]);

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  const handleExport = async () => {
    setError('');
    try {
      await exportReportCsv(reportType, buildParams());
    } catch {
      setError('Failed to export CSV report');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Reports</h1>
          <p className="text-sm text-neutral-500">Financial, inventory, and party reports computed from live records.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <ExportButtons resource={reportType} params={buildParams()} compact />
          <Button variant="secondary" size="sm" onClick={() => window.print()}>Print</Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 print:hidden">
        {REPORT_OPTIONS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => { setReportType(opt.id); setPage(1); }}
            className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
              reportType === opt.id
                ? 'bg-primary-600 text-white'
                : 'bg-white border border-neutral-200 text-neutral-700 hover:bg-neutral-50'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-3 print:hidden">
        <Input label="Start Date" type="date" value={startDate} onChange={(e) => { setPage(1); setStartDate(e.target.value); }} />
        <Input label="End Date" type="date" value={endDate} onChange={(e) => { setPage(1); setEndDate(e.target.value); }} />
        <div className="space-y-1">
          <label htmlFor="rep-pay" className="block text-sm font-medium text-neutral-700">Payment Status</label>
          <select
            id="rep-pay"
            value={paymentStatus}
            onChange={(e) => { setPage(1); setPaymentStatus(e.target.value); }}
            className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white"
          >
            <option value="all">All</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
          </select>
        </div>
        <Input label="Search" placeholder="Invoice / PO #..." value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
      )}

      {loading ? (
        <div className="flex justify-center py-12"><LoadingSpinner /></div>
      ) : report ? (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-neutral-900">{report.title}</h2>

          {report.summary && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              {Object.entries(report.summary).map(([key, val]) => (
                <div key={key} className="rounded-lg bg-neutral-50 border border-neutral-100 p-3">
                  <p className="text-xs text-neutral-500 capitalize">{key.replace(/([A-Z])/g, ' $1')}</p>
                  <p className="text-base font-bold text-neutral-900">
                    {typeof val === 'number' && !key.toLowerCase().includes('count') && !key.toLowerCase().includes('movements')
                      ? formatCurrency(val)
                      : val}
                  </p>
                </div>
              ))}
            </div>
          )}

          {!report.rows?.length ? (
            <p className="py-8 text-center text-sm text-neutral-400">No records match the selected filters.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    {report.columns.map((col) => (
                      <th key={col.key} className="py-2 px-3 font-medium">{col.label}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {report.rows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-neutral-50">
                      {report.columns.map((col) => (
                        <td key={col.key} className="py-2 px-3 text-neutral-700">
                          {CURRENCY_KEYS.has(col.key) && typeof row[col.key] === 'number'
                            ? formatCurrency(row[col.key])
                            : row[col.key]}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {report.meta && report.meta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600 print:hidden">
              <span>Page {report.meta.page} of {report.meta.totalPages}</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={page >= report.meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
