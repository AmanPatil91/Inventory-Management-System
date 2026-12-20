import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency, formatDate } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { deleteCustomer, fetchCustomer } from '../customersApi';

export default function CustomerDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.CUSTOMERS_MANAGE);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchCustomer(id)
      .then(setData)
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load customer'))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDelete = async () => {
    try {
      const res = await deleteCustomer(id);
      if (res.data?.action === 'deactivated') {
        setData((prev) => ({ ...prev, customer: res.data.customer }));
        setFeedback(res.message);
      } else {
        navigate('/customers', { replace: true });
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete customer');
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  if (error && !data) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
        <Link to="/customers"><Button variant="secondary">Back to Customers</Button></Link>
      </div>
    );
  }

  const { customer, salesHistory = [] } = data;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link to="/customers" className="text-sm text-primary-600 hover:underline">← Back to Customers</Link>
          <h1 className="mt-1 text-2xl font-bold text-neutral-900">{customer.name}</h1>
          {customer.companyName && <p className="text-sm text-neutral-500">{customer.companyName}</p>}
        </div>
        {canManage && (
          <div className="flex gap-2">
            <Link to={`/customers/${customer.id}/edit`}><Button>Edit</Button></Link>
            <Button variant="danger" onClick={handleDelete}>
              {customer.hasTransactionHistory || customer.outstandingReceivableBalance > 0 ? 'Deactivate' : 'Delete'}
            </Button>
          </div>
        )}
      </div>

      {feedback && <div className="rounded-lg border border-warning-500 bg-warning-50 px-4 py-3 text-sm text-warning-600">{feedback}</div>}
      {error && <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Opening Receivable Balance</p>
          <p className="mt-1 text-2xl font-bold text-neutral-900">{formatCurrency(customer.openingReceivableBalance)}</p>
        </div>
        <div className="rounded-xl border border-neutral-200 bg-white p-5 shadow-sm">
          <p className="text-sm text-neutral-500">Outstanding Receivable Balance</p>
          <p className="mt-1 text-2xl font-bold text-primary-600">{formatCurrency(customer.outstandingReceivableBalance)}</p>
        </div>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm">
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div><dt className="text-neutral-500">Phone</dt><dd className="text-neutral-900">{customer.phone || '—'}</dd></div>
          <div><dt className="text-neutral-500">Email</dt><dd className="text-neutral-900">{customer.email || '—'}</dd></div>
          <div><dt className="text-neutral-500">GSTIN</dt><dd className="font-mono text-neutral-900">{customer.gstin || '—'}</dd></div>
          <div><dt className="text-neutral-500">Status</dt><dd className="text-neutral-900">{customer.isActive ? 'Active' : 'Inactive'}</dd></div>
          <div className="sm:col-span-2"><dt className="text-neutral-500">Address</dt><dd className="text-neutral-900">{customer.address || '—'}</dd></div>
          {customer.notes && <div className="sm:col-span-2"><dt className="text-neutral-500">Notes</dt><dd className="text-neutral-700">{customer.notes}</dd></div>}
        </dl>
      </div>

      <div className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-3">
        <h2 className="text-lg font-semibold text-neutral-900">Sales History</h2>
        {salesHistory.length === 0 ? (
          <p className="text-sm text-neutral-500">No sales invoices recorded for this customer yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Invoice #</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 px-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {salesHistory.map((s) => (
                  <tr key={s.id || s._id}>
                    <td className="py-2 px-3">{formatDate(s.createdAt)}</td>
                    <td className="py-2 px-3 font-mono text-xs">{s.invoiceNumber || s.id}</td>
                    <td className="py-2 px-3">{s.status}</td>
                    <td className="py-2 px-3 text-right">{formatCurrency(s.grandTotal)}</td>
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
