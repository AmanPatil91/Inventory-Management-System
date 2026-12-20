import React, { useState } from 'react';
import { Button, Input } from './uiComponents';

export default function PartyForm({
  partyType = 'supplier', // 'supplier' | 'customer'
  initialValues,
  onSubmit,
  onCancel,
  submitLabel = 'Save',
  submitting = false,
  serverError = '',
}) {
  const balanceKey =
    partyType === 'supplier' ? 'openingPayableBalance' : 'openingReceivableBalance';
  const balanceLabel =
    partyType === 'supplier' ? 'Opening Payable Balance' : 'Opening Receivable Balance';
  const isEditing = Boolean(initialValues);

  const [form, setForm] = useState({
    name: initialValues?.name || '',
    companyName: initialValues?.companyName || '',
    phone: initialValues?.phone || '',
    email: initialValues?.email || '',
    address: initialValues?.address || '',
    gstin: initialValues?.gstin || '',
    [balanceKey]: initialValues?.[balanceKey] ?? 0,
    notes: initialValues?.notes || '',
    isActive: initialValues?.isActive !== false,
  });
  const [errors, setErrors] = useState({});

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: '' }));
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Name must be at least 2 characters';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      next.email = 'Please enter a valid email address';
    }
    if (!isEditing) {
      const bal = Number(form[balanceKey]);
      if (Number.isNaN(bal) || bal < 0) {
        next[balanceKey] = `${balanceLabel} cannot be negative`;
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      companyName: form.companyName.trim(),
      phone: form.phone.trim(),
      email: form.email.trim().toLowerCase(),
      address: form.address.trim(),
      gstin: form.gstin.trim().toUpperCase(),
      notes: form.notes.trim(),
      isActive: form.isActive,
    };
    if (!isEditing) {
      payload[balanceKey] = Number(form[balanceKey] || 0);
    }

    onSubmit(payload);
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-6"
    >
      {serverError && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">
          {serverError}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Name *"
          placeholder="Contact person name"
          value={form.name}
          onChange={(e) => updateField('name', e.target.value)}
          error={errors.name}
        />
        <Input
          label="Company Name"
          placeholder="Business / company name"
          value={form.companyName}
          onChange={(e) => updateField('companyName', e.target.value)}
        />
        <Input
          label="Phone"
          placeholder="+1 555 0100"
          value={form.phone}
          onChange={(e) => updateField('phone', e.target.value)}
        />
        <Input
          label="Email"
          type="email"
          placeholder="contact@company.com"
          value={form.email}
          onChange={(e) => updateField('email', e.target.value)}
          error={errors.email}
        />
        <Input
          label="GSTIN"
          placeholder="Optional tax identifier"
          value={form.gstin}
          onChange={(e) => updateField('gstin', e.target.value.toUpperCase())}
        />
        {!isEditing && (
          <Input
            label={balanceLabel}
            type="number"
            min="0"
            step="0.01"
            value={form[balanceKey]}
            onChange={(e) => updateField(balanceKey, e.target.value)}
            error={errors[balanceKey]}
          />
        )}
      </div>

      <Input
        label="Address"
        placeholder="Street, city, state, postal code"
        value={form.address}
        onChange={(e) => updateField('address', e.target.value)}
      />

      <div className="space-y-1">
        <label htmlFor="party-notes" className="block text-sm font-medium text-neutral-700">
          Notes
        </label>
        <textarea
          id="party-notes"
          rows={3}
          value={form.notes}
          onChange={(e) => updateField('notes', e.target.value)}
          placeholder="Optional notes..."
          className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-primary-500 outline-none"
        />
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-neutral-700">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => updateField('isActive', e.target.checked)}
          className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
        />
        Active
      </label>

      <div className="flex gap-3 pt-2 border-t border-neutral-100">
        <Button type="submit" disabled={submitting}>
          {submitting ? 'Saving...' : submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
