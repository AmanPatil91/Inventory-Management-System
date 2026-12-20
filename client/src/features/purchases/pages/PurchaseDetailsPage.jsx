import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { downloadExportFile } from '../../../shared/components/ui/ExportButtons';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import {
  cancelPurchase,
  fetchPurchase,
  receivePurchase,
  recordPurchasePayment,
} from '../purchasesApi';

export default function PurchaseDetailsPage() {
  const { id } = useParams();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.PURCHASES_MANAGE);

  const [purchase, setPurchase] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('bank_transfer');
  const [payRef, setPayRef] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancel, setShowCancel] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchPurchase(id);
      setPurchase(data);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load purchase');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const handleReceive = async () => {
    setError(''); setFeedback('');
    try {
      const updated = await receivePurchase(id);
      setPurchase(updated);
      setFeedback('Purchase received. Inventory and supplier payable balance updated.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to receive purchase');
    }
  };

  const handlePayment = async (e) => {
    e.preventDefault();
    setError(''); setFeedback('');
    try {
      const updated = await recordPurchasePayment(id, {
        amount: Number(payAmount),
        method: payMethod,
        reference: payRef,
      });
      setPurchase(updated);
      setPayAmount('');
      setPayRef('');
      setFeedback('Supplier payment recorded.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to record payment');
    }
  };

  const handleCancel = async () => {
    setError(''); setFeedback('');
    try {
      const updated = await cancelPurchase(id, cancelReason.trim());
      setPurchase(updated);
      setShowCancel(false);
      setCancelReason('');
      setFeedback('Purchase cancelled.');
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to cancel purchase');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (!purchase) return <div role="alert" className="text-error-600 p-4">{error || 'Purchase not found'}</div>;

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/purchases" className="text-sm text-primary-600 hover:underline">← Back to Purchases</Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900 font-mono">{purchase.purchaseNumber}</h1>
          <p className="text-sm text-neutral-500">Supplier: {purchase.supplier?.name || '—'} · {formatDate(purchase.purchaseDate)}</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() =>
                downloadExportFile({
                  url: `/exports/purchase-order/${purchase.id}`,
                  filename: `${purchase.purchaseNumber}.pdf`,
                })
              }
            >
              Download PDF
            </Button>
            {purchase.status === 'draft' && (
              <>
                <Link to={`/purchases/${purchase.id}/edit`}><Button variant="secondary">Edit Draft</Button></Link>
                <Button onClick={handleReceive}>Receive Purchase</Button>
              </>
            )}
            {purchase.status !== 'cancelled' && (
              <Button variant="danger" onClick={() => setShowCancel((v) => !v)}>Cancel Purchase</Button>
            )}
          </div>
        )}
      </div>

      {feedback && <div className="rounded-lg border border-success-500 bg-success-50 px-4 py-3 text-sm text-success-600">{feedback}</div>}
      {error && <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>}

      {showCancel && (
        <div className="rounded-xl border border-error-200 bg-error-50 p-4 space-y-3">
          <p className="text-sm font-medium text-error-600">
            Cancel this purchase? {purchase.status === 'received' ? 'Received stock will be reversed via the Inventory Engine.' : ''}
          </p>
          <Input label="Cancellation Reason *" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="danger" size="sm" onClick={handleCancel}>Confirm Cancel</Button>
            <Button variant="ghost" size="sm" onClick={() => setShowCancel(false)}>Keep</Button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-xs text-neutral-500">Status</p><p className="text-lg font-semibold capitalize">{purchase.status}</p></div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-xs text-neutral-500">Grand Total</p><p className="text-lg font-bold">{formatCurrency(purchase.grandTotal)}</p></div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-xs text-neutral-500">Paid</p><p className="text-lg font-semibold text-success-600">{formatCurrency(purchase.paidAmount)}</p></div>
        <div className="rounded-xl border border-neutral-200 bg-white p-4"><p className="text-xs text-neutral-500">Due</p><p className="text-lg font-semibold text-error-600">{formatCurrency(purchase.dueAmount)}</p></div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm overflow-x-auto">
        <h2 className="text-lg font-semibold mb-3">Items</h2>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b border-neutral-200 text-neutral-500">
              <th className="py-2 px-3">Product</th>
              <th className="py-2 px-3">Qty</th>
              <th className="py-2 px-3">Rate</th>
              <th className="py-2 px-3">Discount</th>
              <th className="py-2 px-3">Tax</th>
              <th className="py-2 px-3 text-right">Line Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-neutral-100">
            {purchase.items.map((it, i) => (
              <tr key={i}>
                <td className="py-2 px-3 font-medium">{it.name} <span className="text-xs text-neutral-400">({it.sku})</span></td>
                <td className="py-2 px-3">{it.quantity} {it.unit}</td>
                <td className="py-2 px-3">{formatCurrency(it.purchaseRate)}</td>
                <td className="py-2 px-3">{formatCurrency(it.discount)}</td>
                <td className="py-2 px-3">{formatCurrency(it.taxAmount)} ({it.taxPercentage}%)</td>
                <td className="py-2 px-3 text-right font-medium">{formatCurrency(it.lineTotal)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {canManage && purchase.status === 'received' && purchase.dueAmount > 0 && (
        <form onSubmit={handlePayment} className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold">Record Supplier Payment</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Input label={`Amount (max ${purchase.dueAmount})`} type="number" step="0.01" min="0.01" max={purchase.dueAmount} value={payAmount} onChange={(e) => setPayAmount(e.target.value)} />
            <div className="space-y-1">
              <label className="block text-sm font-medium text-neutral-700">Method</label>
              <select value={payMethod} onChange={(e) => setPayMethod(e.target.value)} className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white">
                <option value="bank_transfer">Bank Transfer</option>
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="cheque">Cheque</option>
              </select>
            </div>
            <Input label="Reference" value={payRef} onChange={(e) => setPayRef(e.target.value)} placeholder="Optional ref #" />
          </div>
          <Button type="submit">Record Payment</Button>
        </form>
      )}

      {purchase.payments?.length > 0 && (
        <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
          <h2 className="text-lg font-semibold">Payment History</h2>
          <ul className="divide-y divide-neutral-100 text-sm">
            {purchase.payments.map((pay, i) => (
              <li key={pay._id || i} className="py-2 flex justify-between">
                <span>{formatDate(pay.paidAt)} · {pay.method}{pay.reference ? ` (${pay.reference})` : ''}</span>
                <span className="font-semibold text-success-600">{formatCurrency(pay.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
