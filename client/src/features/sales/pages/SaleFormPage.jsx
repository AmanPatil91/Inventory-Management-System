import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { formatCurrency } from '../../../shared/utils';
import { fetchCustomers } from '../../customers/customersApi';
import { fetchProducts } from '../../products/productsApi';
import { createSale, fetchSale, updateSale } from '../salesApi';

const EMPTY_ITEM = { product: '', quantity: 1, sellingPrice: 0, discount: 0, taxPercentage: 0 };

function calcPreview(items) {
  let subtotalCents = 0;
  let taxCents = 0;
  let discountCents = 0;
  for (const item of items) {
    const qty = Number(item.quantity || 0);
    const rateCents = Math.round(Number(item.sellingPrice || 0) * 100);
    const gross = Math.round(rateCents * qty);
    const disc = Math.min(Math.round(Number(item.discount || 0) * 100), gross);
    const taxable = gross - disc;
    const tax = Math.round((taxable * Number(item.taxPercentage || 0)) / 100);
    discountCents += disc;
    subtotalCents += taxable;
    taxCents += tax;
  }
  return {
    subtotal: subtotalCents / 100,
    totalDiscount: discountCents / 100,
    totalTax: taxCents / 100,
    grandTotal: (subtotalCents + taxCents) / 100,
  };
}

export default function SaleFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [customer, setCustomer] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState('');
  const [items, setItems] = useState([{ ...EMPTY_ITEM }]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [custRes, prodRes] = await Promise.all([
          fetchCustomers({ limit: 100 }),
          fetchProducts({ limit: 100 }),
        ]);
        if (!active) return;
        setCustomers(custRes.data?.customers || []);
        setProducts(prodRes.data?.products || []);

        if (isEditing) {
          const sale = await fetchSale(id);
          if (!active) return;
          setCustomer(sale.customer?.id || sale.customer || '');
          setInvoiceDate(sale.invoiceDate ? sale.invoiceDate.slice(0, 10) : new Date().toISOString().slice(0, 10));
          setNotes(sale.notes || '');
          setItems(
            sale.items.map((it) => ({
              product: it.product?.id || it.product,
              quantity: it.quantity,
              sellingPrice: it.sellingPrice,
              discount: it.discount,
              taxPercentage: it.taxPercentage,
            }))
          );
        }
      } catch (err) {
        if (active) setError(err?.response?.data?.message || 'Failed to load form data');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [id, isEditing]);

  const updateLine = (idx, field, value) => {
    setItems((prev) => {
      const next = [...prev];
      next[idx] = { ...next[idx], [field]: value };
      if (field === 'product') {
        const prod = products.find((p) => p.id === value);
        if (prod) {
          next[idx].sellingPrice = prod.sellingPrice;
          next[idx].taxPercentage = prod.taxPercentage ?? 0;
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!customer) { setError('Please select a customer'); return; }
    if (items.some((i) => !i.product || Number(i.quantity) <= 0)) {
      setError('Every line item requires a product and a positive quantity');
      return;
    }

    const payload = {
      customer,
      invoiceDate,
      notes,
      items: items.map((i) => ({
        product: i.product,
        quantity: Number(i.quantity),
        sellingPrice: Number(i.sellingPrice),
        discount: Number(i.discount || 0),
        taxPercentage: Number(i.taxPercentage || 0),
      })),
    };

    setSubmitting(true);
    try {
      const saved = isEditing ? await updateSale(id, payload) : await createSale(payload);
      navigate(`/sales/${saved.id}`, { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to save draft invoice');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><LoadingSpinner /></div>;
  const totals = calcPreview(items);

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <Link to="/sales" className="text-sm text-primary-600 hover:underline">← Back to Sales</Link>
        <h1 className="mt-1 text-2xl font-bold text-neutral-900">
          {isEditing ? 'Edit Draft Invoice' : 'Create Draft Invoice'}
        </h1>
        <p className="text-sm text-neutral-500">Draft invoices do not reduce inventory until completed.</p>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-600">{error}</div>
      )}

      <form onSubmit={handleSubmit} className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="sale-customer" className="block text-sm font-medium text-neutral-700">Customer *</label>
            <select
              id="sale-customer"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="">Select customer</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>{c.name}{c.companyName ? ` (${c.companyName})` : ''}</option>
              ))}
            </select>
          </div>
          <Input label="Invoice Date" type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-800">Line Items</h2>
            <Button type="button" size="sm" variant="secondary" onClick={() => setItems((p) => [...p, { ...EMPTY_ITEM }])}>
              + Add Item
            </Button>
          </div>

          {items.map((item, idx) => (
            <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end border border-neutral-100 rounded-lg p-3">
              <div className="md:col-span-4 space-y-1">
                <label className="text-xs font-medium text-neutral-600">Product</label>
                <select
                  value={item.product}
                  onChange={(e) => updateLine(idx, 'product', e.target.value)}
                  className="w-full px-2 py-2 text-sm border border-neutral-300 rounded-md bg-white"
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — Stock: {p.currentStock ?? 0}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <Input label="Qty" type="number" min="1" value={item.quantity} onChange={(e) => updateLine(idx, 'quantity', e.target.value)} />
              </div>
              <div className="md:col-span-2">
                <Input label="Price" type="number" min="0" step="0.01" value={item.sellingPrice} onChange={(e) => updateLine(idx, 'sellingPrice', e.target.value)} />
              </div>
              <div className="md:col-span-1">
                <Input label="Disc" type="number" min="0" step="0.01" value={item.discount} onChange={(e) => updateLine(idx, 'discount', e.target.value)} />
              </div>
              <div className="md:col-span-2">
                <Input label="Tax %" type="number" min="0" max="100" step="0.01" value={item.taxPercentage} onChange={(e) => updateLine(idx, 'taxPercentage', e.target.value)} />
              </div>
              <div className="md:col-span-1">
                {items.length > 1 && (
                  <Button type="button" size="sm" variant="danger" onClick={() => setItems((p) => p.filter((_, i) => i !== idx))}>
                    ×
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-1">
            <label htmlFor="sale-notes" className="block text-sm font-medium text-neutral-700">Notes</label>
            <textarea
              id="sale-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md focus:ring-2 focus:ring-primary-500 outline-none"
            />
          </div>
          <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-4 space-y-2 text-sm">
            <div className="flex justify-between"><span>Discount</span><span>{formatCurrency(totals.totalDiscount)}</span></div>
            <div className="flex justify-between"><span>Subtotal</span><span>{formatCurrency(totals.subtotal)}</span></div>
            <div className="flex justify-between"><span>Tax</span><span>{formatCurrency(totals.totalTax)}</span></div>
            <div className="flex justify-between font-bold text-base border-t border-neutral-200 pt-2">
              <span>Grand Total</span><span>{formatCurrency(totals.grandTotal)}</span>
            </div>
          </div>
        </div>

        <div className="flex gap-3">
          <Button type="submit" disabled={submitting}>{submitting ? 'Saving...' : isEditing ? 'Save Draft' : 'Create Draft'}</Button>
          <Button type="button" variant="secondary" onClick={() => navigate('/sales')}>Cancel</Button>
        </div>
      </form>
    </div>
  );
}
