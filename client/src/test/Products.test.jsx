import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../app/providers/AuthContext';
import ProductForm from '../features/products/components/ProductForm';
import CategoriesPage from '../features/categories/pages/CategoriesPage';
import ProductsPage from '../features/products/pages/ProductsPage';
import api from '../shared/services/apiClient';
import { PERMISSIONS } from '../shared/utils/permissions';

vi.mock('../shared/services/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

const MANAGER_ME = {
  data: {
    data: {
      user: { id: 'm1', name: 'Manager User', email: 'm@example.com', role: 'manager' },
      permissions: [
        PERMISSIONS.CATEGORIES_VIEW,
        PERMISSIONS.CATEGORIES_MANAGE,
        PERMISSIONS.PRODUCTS_VIEW,
        PERMISSIONS.PRODUCTS_MANAGE,
      ],
    },
  },
};

describe('Products & Categories Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('validates required fields in ProductForm before submit', () => {
    const onSubmit = vi.fn();
    render(
      <ProductForm
        categories={[{ id: 'cat1', name: 'Electronics' }]}
        onSubmit={onSubmit}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /save product/i }));

    expect(screen.getByText(/product name must be at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/sku is required/i)).toBeInTheDocument();
    expect(screen.getByText(/please select a category/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('renders CategoriesPage and lists fetched categories', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve(MANAGER_ME);
      if (url === '/categories') {
        return Promise.resolve({
          data: {
            data: {
              categories: [
                { id: 'c1', name: 'Electronics', description: 'Gadgets', productCount: 3, isActive: true },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <CategoriesPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Electronics')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add category/i })).toBeInTheDocument();
  });

  it('renders ProductsPage with products and stock status badge', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve(MANAGER_ME);
      if (url === '/categories') {
        return Promise.resolve({ data: { data: { categories: [] } } });
      }
      if (url === '/products') {
        return Promise.resolve({
          data: {
            data: {
              products: [
                {
                  id: 'p1',
                  name: 'Barcode Scanner',
                  sku: 'BS-100',
                  category: { id: 'c1', name: 'Electronics' },
                  sellingPrice: 49.99,
                  currentStock: 0,
                  unit: 'pcs',
                  stockStatus: 'out_of_stock',
                  isActive: true,
                },
              ],
            },
            meta: { page: 1, totalPages: 1, total: 1 },
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <ProductsPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Barcode Scanner')).toBeInTheDocument();
    expect(screen.getByText('BS-100')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByText(/0 pcs · Out of Stock/i)).toBeInTheDocument();
    });
  });
});
