import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { downloadExportFile } from '../../../shared/components/ui/ExportButtons';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { cancelSale, completeSale, fetchSale, recordSalePayment } from '../salesApi';

export default function SaleDetailsPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.SALES_MANAGE);

  const [sale, setSale] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('cash');
  const [payRef, setPayRef] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSale(id);
      setSale(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load invoice');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleComplete = async () => {
    setError(''); setFeedback('');
    try {
      const updated = await completeSale(id);
      setSale(updated);
      setFeedback('Sale completed. Inventory and customer receivable balance updated.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to complete sale');
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setError(''); setFeedback('');
    try {
      const updated = await recordSalePayment(id, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef,
      });
      setSale(updated);
      setPayAmount('');
      setPayRef('');
      setFeedback('Customer payment recorded.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to record payment');
    }
  };

  const handleCancel = async () => {
    setError(''); setFeedback('');
    try {
      const updated = await cancelSale(id, cancelReason.trim());
      setSale(updated);
      setShowCancel(false);
      setCancelReason('');
      setFeedback('Invoice cancelled.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to cancel invoice');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!sale) return <div role="alert" className="text-error-600 p-4">{error || 'Invoice not found'}</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 print:hidden">
        <div>
          <Link to="/sales" className="text-sm text-primary-600 hover:underline">← Back to Sales</Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900 font-mono">{sale.invoiceNumber}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => window.print()}>Print Invoice</Button>
          <Button
            variant="secondary"
            onClick={() =>
              downloadExportFile({
                url: `/exports/invoice/${sale.id}`,
                filename: `${sale.invoiceNumber}.pdf`,
              })
            }
          >
            Download PDF
          </Button>
          {canManage && sale.status === 'draft' && (
            <>
              <Link to={`/sales/${sale.id}/edit`}><Button variant="secondary">Edit Draft</Button></Link>
              <Button onClick={handleComplete}>Complete Sale</Button>
            </>
          )}
          {canManage && sale.status !== 'cancelled' && (
            <Button variant="danger" onClick={() => setShowCancel((v) => !v)}>Cancel</Button>
          )}
        </div>
      </div>

      {feedback && <div className="print:hidden rounded-lg border border-success-500 bg-success-50 px-4 py-3 text-sm text-success-600">{feedback}</div>}
      {error && <div role="alert" className="print:hidden rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>}

      {showCancel && (
        <div className="print:hidden rounded-xl border border-error-200 bg-error-50 p-4 space-y-3">
          <p className="text-sm font-medium text-error-600">
            Cancel this invoice? {sale.status === 'completed' ? 'Sold stock will be returned via the Inventory Engine.' : ''}
          </p>
          <Input label="Cancellation Reason *" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="danger" size="sm" onClick={handleCancel}>Confirm Cancel</Button>
            <Button variant="ghost" size="sm" onClick={() => setShowCancel(false)}>Keep</Button>
          </div>
        </div>
      )}

      {/* Printable Invoice Layout */}
      <div className="rounded-xl border border-neutral-200 bg-white p-8 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:justify-between gap-4 border-b border-neutral-200 pb-6">
          <div>
            <h2 className="text-2xl font-bold text-neutral-900">INVOICE</h2>
            <p className="text-sm text-neutral-600 mt-1">Inventory Management System</p>
          </div>
          <div className="sm:text-right text-sm space-y-1">
            <p className="font-mono font-semibold text-neutral-900">{sale.invoiceNumber}</p>
            <p className="text-neutral-600">Date: {formatDate(sale.invoiceDate)}</p>
            <p className="capitalize">Status: <strong>{sale.status}</strong> · Payment: <strong>{sale.paymentStatus}</strong></p>
          </div>
        </div>

        <div className="text-sm">
          <p className="text-xs font-semibold uppercase text-neutral-500 mb-1">Bill To</p>
          <p className="font-semibold text-neutral-900">{sale.customer?.name || '—'}</p>
          {sale.customer?.companyName && <p className="text-neutral-700">{sale.customer.companyName}</p>}
          {sale.customer?.address && <p className="text-neutral-600">{sale.customer.address}</p>}
          {sale.customer?.phone && <p className="text-neutral-600">Phone: {sale.customer.phone}</p>}
          {sale.customer?.email && <p className="text-neutral-600">Email: {sale.customer.email}</p>}
          {sale.customer?.gstin && <p className="text-neutral-600 font-mono">GSTIN: {sale.customer.gstin}</p>}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead>
              <tr className="border-b border-neutral-200 text-neutral-500">
                <th className="py-2 px-2">Item</th>
                <th className="py-2 px-2">Qty</th>
                <th className="py-2 px-2">Unit Price</th>
                <th className="py-2 px-2">Discount</th>
                <th className="py-2 px-2">Tax</th>
                <th className="py-2 px-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {sale.items.map((it, i) => (
                <tr key={i}>
                  <td className="py-2 px-2 font-medium">{it.name} <span className="text-xs text-neutral-400">({it.sku})</span></td>
                  <td className="py-2 px-2">{it.quantity} {it.unit}</td>
                  <td className="py-2 px-2">{formatCurrency(it.sellingPrice)}</td>
                  <td className="py-2 px-2">{formatCurrency(it.discount)}</td>
                  <td className="py-2 px-2">{formatCurrency(it.taxAmount)} ({it.taxPercentage}%)</td>
                  <td className="py-2 px-2 text-right font-medium">{formatCurrency(it.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex justify-end">
          <div className="w-full max-w-xs space-y-2 text-sm">
            <div className="flex justify-between"><span>Discount</span><span>{formatCurrency(sale.totalDiscount)}</span></div>
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(sale.subtotal)}</span></div>
            <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(sale.totalTax)}</span></div>
            <div className="flex justify-between text-base font-bold border-t border-neutral-200 pt-2">
              <span>Grand Total</span><span>{formatCurrency(sale.grandTotal)}</span>
            </div>
            <div className="flex justify-between text-success-600"><span>Paid</span><span>{formatCurrency(sale.paidAmount)}</span></div>
            <div className="flex justify-between text-error-600 font-semibold"><span>Balance Due</span><span>{formatCurrency(sale.dueAmount)}</span></div>
          </div>
        </div>

        {sale.notes && (
          <div className="pt-4 border-t border-neutral-100 text-sm text-neutral-600">
            <span className="font-medium text-neutral-700">Notes: </span>{sale.notes}
          </div>
        )}
      </div>

      {canManage && sale.status === 'completed' && sale.dueAmount > 0 && (
        <form onSubmit={handlePayment} className="print:hidden rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold">Record Customer Payment</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label={`Amount (max ${sale.dueAmount})`} type="number" step="0.01" min="0.01" max={sale.dueAmount} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-neutral-700">Method</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white">
                <option value="cash">Cash</option>
                <option value="card">Card</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <Input label="Reference" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Optional ref #" />
          </div>
          <Button type="submit">Record Payment</Button>
        </form>
      )}
    </div>
  );
}
