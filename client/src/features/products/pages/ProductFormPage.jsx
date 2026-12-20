import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import { fetchCategories } from '../../categories/categoriesApi';
import { createProduct, fetchProduct, updateProduct } from '../productsApi';
import ProductForm from '../components/ProductForm';

function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    return data.errors.map((e) => e.message).join('. ');
  }
  return data?.message || fallback;
}

export default function ProductFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [categories, setCategories] = useState([]);
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const catRes = await fetchCategories({ limit: 100 });
        if (!active) return;
        setCategories(catRes.data?.categories || []);

        if (isEditing) {
          const prod = await fetchProduct(id);
          if (!active) return;
          setProduct(prod);
        }
      } catch (err) {
        if (!active) return;
        setError(getErrorMessage(err, 'Failed to load form data'));
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEditing]);

  const handleSubmit = async (payload) => {
    setSubmitting(true);
    setError('');
    try {
      const saved = isEditing ? await updateProduct(id, payload) : await createProduct(payload);
      navigate(`/products/${saved.id}`, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, `Failed to ${isEditing ? 'update' : 'create'} product`));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-neutral-900">
          {isEditing ? 'Edit Product' : 'Add Product'}
        </h1>
        <p className="text-sm text-neutral-500">
          {isEditing
            ? 'Update product metadata, pricing, and reorder level. Stock levels are managed in Inventory.'
            : 'Add a new product to the catalog.'}
        </p>
      </div>

      <ProductForm
        initialValues={product}
        categories={categories}
        onSubmit={handleSubmit}
        onCancel={() => navigate(isEditing ? `/products/${id}` : '/products')}
        submitLabel={isEditing ? 'Save Changes' : 'Create Product'}
        submitting={submitting}
        serverError={error}
      />
    </div>
  );
}
