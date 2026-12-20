import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import CsvImportModal from '../../../shared/components/ui/CsvImportModal';
import { formatCurrency } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { deleteCustomer, fetchCustomers, updateCustomerStatus } from '../customersApi';

export default function CustomersPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.CUSTOMERS_MANAGE);

  const [customers, setCustomers] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [importOpen, setImportOpen] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10, status };
      if (search.trim()) params.search = search.trim();
      const res = await fetchCustomers(params);
      setCustomers(res.data?.customers || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [page, search, status]);

  useEffect(() => {
    const timer = setTimeout(loadCustomers, 200);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  const handleToggleStatus = async (customer) => {
    setError('');
    setFeedback('');
    try {
      await updateCustomerStatus(customer.id, !customer.isActive);
      setFeedback(`Customer "${customer.name}" ${!customer.isActive ? 'activated' : 'deactivated'}.`);
      await loadCustomers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to update customer status');
    }
  };

  const handleDelete = async (customer) => {
    setError('');
    setFeedback('');
    try {
      const res = await deleteCustomer(customer.id);
      setFeedback(res.message || 'Customer updated.');
      await loadCustomers();
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to delete customer');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Customers</h1>
          <p className="text-sm text-neutral-500">Manage customer accounts, contact details, and receivable balances.</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>Import CSV</Button>
            <Link to="/customers/new"><Button>Add Customer</Button></Link>
          </div>
        )}
      </div>

      {feedback && (
        <div className="rounded-lg border border-success-500 bg-success-50 px-4 py-3 text-sm text-success-600">
          {feedback}
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-w-2xl">
          <Input
            label="Search Customers"
            placeholder="Name, company, phone, email, or GSTIN..."
            value={search}
            onChange={(e) => { setPage(1); setSearch(e.target.value); }}
          />
          <div className="space-y-1">
            <label htmlFor="cust-status" className="block text-sm font-medium text-neutral-700">Status</label>
            <select
              id="cust-status"
              value={status}
              onChange={(e) => { setPage(1); setStatus(e.target.value); }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="all">All</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10"><LoadingSpinner /></div>
        ) : customers.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">No customers found.</div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-3 px-3 font-medium">Name</th>
                    <th className="py-3 px-3 font-medium">Company</th>
                    <th className="py-3 px-3 font-medium">Phone</th>
                    <th className="py-3 px-3 font-medium">Receivable</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {customers.map((c) => (
                    <tr key={c.id} className="hover:bg-neutral-50">
                      <td className="py-3 px-3">
                        <Link to={`/customers/${c.id}`} className="font-medium text-primary-600 hover:underline">
                          {c.name}
                        </Link>
                      </td>
                      <td className="py-3 px-3 text-neutral-600">{c.companyName || '—'}</td>
                      <td className="py-3 px-3 text-neutral-600">{c.phone || '—'}</td>
                      <td className="py-3 px-3 font-medium text-neutral-900">
                        {formatCurrency(c.outstandingReceivableBalance)}
                      </td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${c.isActive ? 'bg-success-50 text-success-600' : 'bg-neutral-100 text-neutral-600'}`}>
                          {c.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                        <Link to={`/customers/${c.id}`}><Button size="sm" variant="ghost">View</Button></Link>
                        {canManage && (
                          <>
                            <Link to={`/customers/${c.id}/edit`}><Button size="sm" variant="ghost">Edit</Button></Link>
                            <Button size="sm" variant="secondary" onClick={() => handleToggleStatus(c)}>
                              {c.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => handleDelete(c)}>Delete</Button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-neutral-100 text-sm text-neutral-600">
              <span>Page {meta.page} of {meta.totalPages} ({meta.total} total)</span>
              <div className="flex gap-2">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</Button>
                <Button size="sm" variant="secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</Button>
              </div>
            </div>
          </>
        )}
      </div>

      {canManage && (
        <CsvImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          module="customers"
          label="Customers"
          onImported={loadCustomers}
        />
      )}
    </div>
  );
}
