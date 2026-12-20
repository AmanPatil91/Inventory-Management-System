import React, { useState } from 'react';
import { Button, Input } from '../../../shared/components/ui/uiComponents';

const UNIT_OPTIONS = ['pcs', 'box', 'kg', 'g', 'liter', 'ml', 'pack', 'meter', 'set'];

function getInitialState(initialValues) {
  return {
    name: initialValues?.name || '',
    sku: initialValues?.sku || '',
    barcode: initialValues?.barcode || '',
    category: initialValues?.category?.id || initialValues?.category?._id || initialValues?.category || '',
    description: initialValues?.description || '',
    unit: initialValues?.unit || 'pcs',
    purchasePrice: initialValues?.purchasePrice ?? '',
    sellingPrice: initialValues?.sellingPrice ?? '',
    taxPercentage: initialValues?.taxPercentage ?? 0,
    minimumStockLevel: initialValues?.minimumStockLevel ?? 0,
    imageUrl: initialValues?.imageUrl || '',
    isActive: initialValues?.isActive !== false,
  };
}

export default function ProductForm({
  initialValues,
  categories = [],
  onSubmit,
  onCancel,
  submitLabel = 'Save Product',
  submitting = false,
  serverError = '',
}) {
  const [form, setForm] = useState(() => getInitialState(initialValues));
  const [errors, setErrors] = useState({});

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: '' }));
    }
  };

  const validate = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Product name must be at least 2 characters';
    if (!form.sku.trim()) next.sku = 'SKU is required';
    if (!form.category) next.category = 'Please select a category';
    if (!form.unit.trim()) next.unit = 'Unit is required';

    const purchase = Number(form.purchasePrice);
    if (form.purchasePrice === '' || Number.isNaN(purchase) || purchase < 0) {
      next.purchasePrice = 'Purchase price must be 0 or greater';
    }

    const selling = Number(form.sellingPrice);
    if (form.sellingPrice === '' || Number.isNaN(selling) || selling < 0) {
      next.sellingPrice = 'Selling price must be 0 or greater';
    }

    const tax = Number(form.taxPercentage);
    if (Number.isNaN(tax) || tax < 0 || tax > 100) {
      next.taxPercentage = 'Tax percentage must be between 0 and 100';
    }

    const minStock = Number(form.minimumStockLevel);
    if (Number.isNaN(minStock) || minStock < 0 || !Number.isInteger(minStock)) {
      next.minimumStockLevel = 'Minimum stock must be a whole number (0 or greater)';
    }

    if (
      form.imageUrl.trim() &&
      !form.imageUrl.trim().startsWith('https://') &&
      !form.imageUrl.trim().startsWith('http://') &&
      !form.imageUrl.trim().startsWith('/')
    ) {
      next.imageUrl = 'Image URL must start with http://, https://, or /';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;

    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim().toUpperCase(),
      category: form.category,
      description: form.description.trim(),
      unit: form.unit.trim(),
      purchasePrice: Number(form.purchasePrice),
      sellingPrice: Number(form.sellingPrice),
      taxPercentage: Number(form.taxPercentage || 0),
      minimumStockLevel: Number(form.minimumStockLevel || 0),
      imageUrl: form.imageUrl.trim(),
      isActive: form.isActive,
    };

    if (form.barcode.trim()) {
      payload.barcode = form.barcode.trim();
    } else if (initialValues) {
      payload.barcode = null;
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
          label="Product Name *"
          placeholder="e.g. Wireless Barcode Scanner"
          value={form.name}
          onChange={(e) => updateField('name', e.target.value)}
          error={errors.name}
        />
        <Input
          label="SKU *"
          placeholder="e.g. WBS-100"
          value={form.sku}
          onChange={(e) => updateField('sku', e.target.value.toUpperCase())}
          error={errors.sku}
        />
        <Input
          label="Barcode"
          placeholder="Optional unique barcode"
          value={form.barcode}
          onChange={(e) => updateField('barcode', e.target.value)}
          error={errors.barcode}
        />

        <div className="space-y-1">
          <label htmlFor="product-category" className="block text-sm font-medium text-neutral-700">
            Category *
          </label>
          <select
            id="product-category"
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
            className={`w-full px-3 py-2 border rounded-md bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none ${
              errors.category ? 'border-error-500' : 'border-neutral-300'
            }`}
          >
            <option value="">Select a category</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
          {errors.category && <p className="text-error-500 text-sm">{errors.category}</p>}
        </div>

        <div className="space-y-1">
          <label htmlFor="product-unit" className="block text-sm font-medium text-neutral-700">
            Unit *
          </label>
          <select
            id="product-unit"
            value={form.unit}
            onChange={(e) => updateField('unit', e.target.value)}
            className={`w-full px-3 py-2 border rounded-md bg-white focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none ${
              errors.unit ? 'border-error-500' : 'border-neutral-300'
            }`}
          >
            {UNIT_OPTIONS.map((unit) => (
              <option key={unit} value={unit}>
                {unit}
              </option>
            ))}
          </select>
          {errors.unit && <p className="text-error-500 text-sm">{errors.unit}</p>}
        </div>

        <Input
          label="Minimum Stock Level"
          type="number"
          min="0"
          step="1"
          value={form.minimumStockLevel}
          onChange={(e) => updateField('minimumStockLevel', e.target.value)}
          error={errors.minimumStockLevel}
        />
        <Input
          label="Purchase Price *"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={form.purchasePrice}
          onChange={(e) => updateField('purchasePrice', e.target.value)}
          error={errors.purchasePrice}
        />
        <Input
          label="Selling Price *"
          type="number"
          min="0"
          step="0.01"
          placeholder="0.00"
          value={form.sellingPrice}
          onChange={(e) => updateField('sellingPrice', e.target.value)}
          error={errors.sellingPrice}
        />
        <Input
          label="Tax Percentage (%)"
          type="number"
          min="0"
          max="100"
          step="0.01"
          value={form.taxPercentage}
          onChange={(e) => updateField('taxPercentage', e.target.value)}
          error={errors.taxPercentage}
        />
        <Input
          label="Product Image URL"
          placeholder="https://example.com/image.png"
          value={form.imageUrl}
          onChange={(e) => updateField('imageUrl', e.target.value)}
          error={errors.imageUrl}
        />
      </div>

      <div className="space-y-1">
        <label htmlFor="product-description" className="block text-sm font-medium text-neutral-700">
          Description
        </label>
        <textarea
          id="product-description"
          rows={3}
          value={form.description}
          onChange={(e) => updateField('description', e.target.value)}
          placeholder="Optional product description..."
          className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-primary-500 focus:border-transparent outline-none"
        />
      </div>

      <label className="inline-flex items-center gap-2 text-sm text-neutral-700">
        <input
          type="checkbox"
          checked={form.isActive}
          onChange={(e) => updateField('isActive', e.target.checked)}
          className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
        />
        Active product
      </label>

      <div className="flex items-center gap-3 pt-2 border-t border-neutral-100">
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
