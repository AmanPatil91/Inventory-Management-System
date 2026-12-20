import React, { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../../app/providers/AuthContext';
import { Button, Input, LoadingSpinner } from '../../../shared/components/ui/uiComponents';
import CsvImportModal from '../../../shared/components/ui/CsvImportModal';
import { PERMISSIONS } from '../../../shared/utils/permissions';
import {
  fetchCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../categoriesApi';

function getErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data?.errors?.length) {
    return data.errors.map((e) => e.message).join('. ');
  }
  return data?.message || fallback;
}

const EMPTY_FORM = { name: '', description: '', isActive: true };

export default function CategoriesPage() {
  const { hasPermission } = useAuth();
  const canManage = hasPermission(PERMISSIONS.CATEGORIES_MANAGE);

  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [nameError, setNameError] = useState('');
  const [saving, setSaving] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const loadCategories = useCallback(async (searchValue = search) => {
    setLoading(true);
    setError('');
    try {
      const res = await fetchCategories(searchValue.trim() ? { search: searchValue.trim() } : {});
      setCategories(res.data?.categories || []);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to load categories'));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadCategories(search);
    }, 200);
    return () => clearTimeout(timer);
  }, [search, loadCategories]);

  const openCreateForm = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setNameError('');
    setFeedback('');
    setFormOpen(true);
  };

  const openEditForm = (category) => {
    setEditingId(category.id);
    setForm({
      name: category.name || '',
      description: category.description || '',
      isActive: category.isActive !== false,
    });
    setFormError('');
    setNameError('');
    setFeedback('');
    setFormOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    if (form.name.trim().length < 2) {
      setNameError('Category name must be at least 2 characters');
      return;
    }
    setNameError('');
    setSaving(true);

    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim(),
        isActive: form.isActive,
      };
      if (editingId) {
        await updateCategory(editingId, payload);
        setFeedback('Category updated successfully.');
      } else {
        await createCategory(payload);
        setFeedback('Category created successfully.');
      }
      setFormOpen(false);
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadCategories(search);
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save category'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (category) => {
    setError('');
    setFeedback('');
    try {
      await deleteCategory(category.id);
      setFeedback(`Category "${category.name}" deleted.`);
      await loadCategories(search);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to delete category'));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-neutral-900">Categories</h1>
          <p className="text-sm text-neutral-500">Organize products into manageable categories.</p>
        </div>
        {canManage && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="secondary" onClick={() => setImportOpen(true)}>Import CSV</Button>
            <Button onClick={openCreateForm}>Add Category</Button>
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

      {formOpen && canManage && (
        <form
          onSubmit={handleSubmit}
          noValidate
          className="rounded-xl border border-neutral-200 bg-white p-6 shadow-sm space-y-4"
        >
          <h2 className="text-lg font-semibold text-neutral-900">
            {editingId ? 'Edit Category' : 'Add Category'}
          </h2>

          {formError && (
            <div role="alert" className="rounded-md border border-error-200 bg-error-50 px-3 py-2 text-sm text-error-600">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Category Name"
              placeholder="e.g. Electronics"
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              error={nameError}
            />
            <Input
              label="Description"
              placeholder="Optional description"
              value={form.description}
              onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            />
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              className="rounded border-neutral-300 text-primary-600 focus:ring-primary-500"
            />
            Active
          </label>

          <div className="flex items-center gap-3">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Category'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setFormOpen(false);
                setEditingId(null);
              }}
            >
              Cancel
            </Button>
          </div>
        </form>
      )}

      <div className="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm space-y-4">
        <div className="max-w-sm">
          <Input
            label="Search categories"
            placeholder="Search by name or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <LoadingSpinner />
          </div>
        ) : categories.length === 0 ? (
          <div className="py-10 text-center text-sm text-neutral-500">
            No categories found.{canManage ? ' Click "Add Category" to create one.' : ''}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-neutral-500">
                  <th className="py-3 px-3 font-medium">Name</th>
                  <th className="py-3 px-3 font-medium">Description</th>
                  <th className="py-3 px-3 font-medium">Products</th>
                  <th className="py-3 px-3 font-medium">Status</th>
                  {canManage && <th className="py-3 px-3 font-medium text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-neutral-50">
                    <td className="py-3 px-3 font-medium text-neutral-900">{cat.name}</td>
                    <td className="py-3 px-3 text-neutral-600">{cat.description || '—'}</td>
                    <td className="py-3 px-3 text-neutral-700">{cat.productCount ?? 0}</td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          cat.isActive
                            ? 'bg-success-50 text-success-600'
                            : 'bg-neutral-100 text-neutral-600'
                        }`}
                      >
                        {cat.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    {canManage && (
                      <td className="py-3 px-3 text-right space-x-2 whitespace-nowrap">
                        <Button size="sm" variant="ghost" onClick={() => openEditForm(cat)}>
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="danger"
                          onClick={() => handleDelete(cat)}
                          title={
                            cat.productCount > 0
                              ? 'Cannot delete while products are assigned'
                              : 'Delete category'
                          }
                        >
                          Delete
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {canManage && (
        <CsvImportModal
          open={importOpen}
          onClose={() => setImportOpen(false)}
          module="categories"
          label="Categories"
          onImported={() => loadCategories(search)}
        />
      )}
    </div>
  );
}
