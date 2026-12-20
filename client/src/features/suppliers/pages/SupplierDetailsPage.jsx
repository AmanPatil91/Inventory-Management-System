import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { deleteSupplier, fetchSupplier } from '../suppliersApi';

export default function SupplierDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.SUPPLIERS_MANAGE);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchSupplier(id)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load supplier'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    try {
      const res = await deleteSupplier(id);
      if (res.data?.action === 'deactivated') {
        setData((prev) => ({ ...prev, supplier: res.data.supplier }));
        setFeedback(res.message);
      } else {
        navigate('/suppliers', { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete supplier');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
        <Link to="/suppliers"><Button variant="secondary">Back to Suppliers</Button></Link>
      </div>
    );
  }

  const { supplier, purchaseHistory = [] } = data;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/suppliers" className="text-sm text-primary-600 hover:underline">← Back to Suppliers</Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">{supplier.name}</h1>
          {supplier.companyName && <p className="text-sm text-neutral-500">{supplier.companyName}</p>}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Link to={`/suppliers/${supplier.id}/edit`}><Button>Edit</Button></Link>
            <Button variant="danger" onClick={handleDelete}>
              {supplier.hasTransactionHistory || supplier.outstandingPayableBalance > 0 ? 'Deactivate' : 'Delete'}
            </Button>
          </div>
        )}
      </div>

      {feedback && <div className="rounded-lg border border-warning-500 bg-warning-50 px-4 py-3 text-sm text-warning-600">{feedback}</div>}
      {error && <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Opening Payable Balance</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{formatCurrency(supplier.openingPayableBalance)}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Outstanding Payable Balance</p>
          <p className="mt-1 text-2xl font-bold text-error-600">{formatCurrency(supplier.outstandingPayableBalance)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div><dt className="text-neutral-500">Phone</dt><dd className="text-neutral-900">{supplier.phone || '—'}</dd></div>
          <div><dt className="text-neutral-500">Email</dt><dd className="text-neutral-900">{supplier.email || '—'}</dd></div>
          <div><dt className="text-neutral-500">GSTIN</dt><dd className="font-mono text-neutral-900">{supplier.gstin || '—'}</dd></div>
          <div><dt className="text-neutral-500">Status</dt><dd className="text-neutral-900">{supplier.isActive ? 'Active' : 'Inactive'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-neutral-500">Address</dt><dd className="text-neutral-900">{supplier.address || '—'}</dd></div>
          {supplier.notes && <div className="sm:col-span-2"><dt className="text-neutral-500">Notes</dt><dd className="text-neutral-700">{supplier.notes}</dd></div>}
        </dl>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-neutral-900">Purchase History</h2>
        {purchaseHistory.length === 0 ? (
          <p className="text-sm text-neutral-500">No purchase orders recorded for this supplier yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Order #</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {purchaseHistory.map((p) => (
                  <tr key={p.id || p._id}>
                    <td className="py-2 px-3">{formatDate(p.createdAt)}</td>
                    <td className="py-2 px-3 font-mono text-xs">{p.purchaseNumber || p.id}</td>
                    <td className="py-2 px-3">{p.status}</td>
                    <td className="py-2 px-3 text-right">{formatCurrency(p.grandTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
