import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import ExportButtons from '../../../shared/components/ui/ExportButtons';
import { formatCurrency } from '../../../shared/utils';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import { fetchCategories } from '../../categories/categoriesApi';
import { deleteProduct, fetchProducts, updateProductStatus } from '../productsApi';

const STOCK_BADGES = {
  in_stock: { label: 'In Stock', className: 'bg-success-50 text-success-600' },
  low_stock: { label: 'Low Stock', className: 'bg-warning-50 text-warning-600' },
  out_of_stock: { label: 'Out of Stock', className: 'bg-error-50 text-error-600' },
};

function getErrorMessage(error, fallback) {
  return error?.response?.data?.message || fallback;
}

export default function ProductsPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.PRODUCTS_MANAGE);

  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [meta, setMeta] = useState({ page: 1, totalPages: 1, total: 0 });

  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [stockStatus, setStockStatus] = useState('');
  const [sort, setSort] = useState('-createdAt');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    fetchCategories({ limit: 100 })
      .then((res) => setCategories(res.data?.categories || []))
      .catch(() => {});
  }, []);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 10, sort };
      if (search.trim()) params.search = search.trim();
      if (category) params.category = category;
      if (stockStatus) params.stockStatus = stockStatus;

      const res = await fetchProducts(params);
      setProducts(res.data?.products || []);
      setMeta(res.meta || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load products'));
    } finally {
      setLoading(false);
    }
  }, [page, sort, search, category, stockStatus]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadProducts();
    }, 200);
    return () => clearTimeout(timer);
  }, [loadProducts]);

  const handleToggleStatus = async (product) => {
    setError('');
    setFeedback('');
    try {
      await updateProductStatus(product.id, !product.isActive);
      setFeedback(`Product "${product.name}" ${!product.isActive ? 'activated' : 'deactivated'}.`);
      await loadProducts();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to update product status'));
    }
  };

  const handleDelete = async (product) => {
    setError('');
    setFeedback('');
    try {
      const res = await deleteProduct(product.id);
      setFeedback(res.message || 'Product updated.');
      await loadProducts();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete product'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Products</h1>
          <p className="text-sm text-neutral-500">Manage product catalog, pricing, and reorder thresholds.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportButtons resource="products" compact />
          {canManage && (
            <Link to="/products/new">
              <Button>Add Product</Button>
            </Link>
          )}
        </div>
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
          <Input
            label="Search"
            placeholder="Name, SKU, or barcode..."
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
          />

          <div className="space-y-1">
            <label htmlFor="filter-category" className="block text-sm font-medium text-neutral-700">
              Category
            </label>
            <select
              id="filter-category"
              value={category}
              onChange={(e) => {
                setPage(1);
                setCategory(e.target.value);
              }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-stock" className="block text-sm font-medium text-neutral-700">
              Stock Status
            </label>
            <select
              id="filter-stock"
              value={stockStatus}
              onChange={(e) => {
                setPage(1);
                setStockStatus(e.target.value);
              }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="">All Stock States</option>
              <option value="in_stock">In Stock</option>
              <option value="low_stock">Low Stock</option>
              <option value="out_of_stock">Out of Stock</option>
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="filter-sort" className="block text-sm font-medium text-neutral-700">
              Sort By
            </label>
            <select
              id="filter-sort"
              value={sort}
              onChange={(e) => {
                setPage(1);
                setSort(e.target.value);
              }}
              className="w-full px-3 py-2 border border-neutral-300 rounded-md bg-white focus:ring-2 focus:ring-primary-500 outline-none"
            >
              <option value="-createdAt">Newest First</option>
              <option value="name">Name (A–Z)</option>
              <option value="-name">Name (Z–A)</option>
              <option value="sku">SKU (A–Z)</option>
              <option value="sellingPrice">Price (Low–High)</option>
              <option value="-sellingPrice">Price (High–Low)</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <LoadingSpinner />
          </div>
        ) : products.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            No products found.{canManage ? ' Click "Add Product" to create one.' : ''}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-3 px-3 font-medium">Product</th>
                    <th className="py-3 px-3 font-medium">SKU</th>
                    <th className="py-3 px-3 font-medium">Category</th>
                    <th className="py-3 px-3 font-medium">Price</th>
                    <th className="py-3 px-3 font-medium">Stock</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-3 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {products.map((product) => {
                    const badge = STOCK_BADGES[product.stockStatus] || STOCK_BADGES.out_of_stock;
                    return (
                      <tr key={product.id} className="hover:bg-neutral-50">
                        <td className="py-3 px-3">
                          <Link
                            to={`/products/${product.id}`}
                            className="font-medium text-primary-600 hover:underline"
                          >
                            {product.name}
                          </Link>
                        </td>
                        <td className="py-3 px-3 font-mono text-xs text-neutral-700">{product.sku}</td>
                        <td className="py-3 px-3 text-neutral-600">
                          {product.category?.name || '—'}
                        </td>
                        <td className="py-3 px-3 text-neutral-700">
                          {formatCurrency(product.sellingPrice)}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${badge.className}`}>
                            {product.currentStock ?? 0} {product.unit} · {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                              product.isActive
                                ? 'bg-success-50 text-success-600'
                                : 'bg-neutral-100 text-neutral-600'
                            }`}
                          >
                            {product.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                          <Link to={`/products/${product.id}`}>
                            <Button size="sm" variant="ghost">View</Button>
                          </Link>
                          {canManage && (
                            <>
                              <Link to={`/products/${product.id}/edit`}>
                                <Button size="sm" variant="ghost">Edit</Button>
                              </Link>
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => handleToggleStatus(product)}
                              >
                                {product.isActive ? 'Deactivate' : 'Activate'}
                              </Button>
                              <Button
                                size="sm"
                                variant="danger"
                                onClick={() => handleDelete(product)}
                              >
                                Delete
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-2 border-t border-neutral-100 text-sm text-neutral-600">
              <span>
                Page {meta.page} of {meta.totalPages} ({meta.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
