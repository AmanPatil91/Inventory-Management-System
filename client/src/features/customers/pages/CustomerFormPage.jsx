import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import PartyForm from '../../../shared/components/ui/PartyForm';
import { LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { createCustomer, fetchCustomer, updateCustomer } from '../customersApi';

export default function CustomerFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    fetchCustomer(id)
      .then((data) => setCustomer(data.customer))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load customer'))
      .finally(() => setLoading(false));
  }, [id, isEditing]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      const saved = isEditing ? await updateCustomer(id, payload) : await createCustomer(payload);
      navigate(`/customers/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save customer');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{isEditing ? 'Edit Customer' : 'Add Customer'}</h1>
        <p className="text-sm text-neutral-500">Maintain customer contact and receivable balance information.</p>
      </div>
      <PartyForm
        partyType="customer"
        initialValues={customer}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEditing ? `/customers/${id}` : '/customers')}
        submitLabel={isEditing ? 'Save Changes' : 'Create Customer'}
        submitting={submitting}
        serverError={error}
      />
    </div>
  );
}
