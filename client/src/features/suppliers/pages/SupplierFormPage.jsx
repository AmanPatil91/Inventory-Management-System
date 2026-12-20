import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import PartyForm from '../../../shared/components/ui/PartyForm';
import { LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { createSupplier, fetchSupplier, updateSupplier } from '../suppliersApi';

export default function SupplierFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [supplier, setSupplier] = useState(null);
  const [loading, setLoading] = useState(isEditing);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    fetchSupplier(id)
      .then((data) => setSupplier(data.supplier))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load supplier'))
      .finally(() => setLoading(false));
  }, [id, isEditing]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      const saved = isEditing ? await updateSupplier(id, payload) : await createSupplier(payload);
      navigate(`/suppliers/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save supplier');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">{isEditing ? 'Edit Supplier' : 'Add Supplier'}</h1>
        <p className="text-sm text-neutral-500">Maintain vendor contact and payable balance information.</p>
      </div>
      <PartyForm
        partyType="supplier"
        initialValues={supplier}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEditing ? `/suppliers/${id}` : '/suppliers')}
        submitLabel={isEditing ? 'Save Changes' : 'Create Supplier'}
        submitting={submitting}
        serverError={error}
      />
    </div>
  );
}
