import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../app/providers/AuthContext';
import InventoryPage from '../features/inventory/pages/InventoryPage';
import StockAdjustmentPage from '../features/inventory/pages/StockAdjustmentPage';
import api from '../shared/services/apiClient';
import { PERMISSIONS } from '../shared/utils/permissions';

vi.mock('../shared/services/apiClient', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

const MANAGER_ME = {
  data: {
    data: {
      user: { id: 'm1', name: 'Manager', email: 'm@example.com', role: 'manager' },
      permissions: [
        PERMISSIONS.INVENTORY_VIEW,
        PERMISSIONS.INVENTORY_MANAGE,
        PERMISSIONS.PRODUCTS_VIEW,
      ],
    },
  },
};

describe('Inventory Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders InventoryPage summary KPIs and stock items', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve(MANAGER_ME);
      if (url === '/inventory/summary') {
        return Promise.resolve({
          data: {
            data: {
              summary: {
                totalProducts: 1,
                totalUnits: 25,
                totalValuation: 500,
                lowStockCount: 0,
                outOfStockCount: 0,
              },
            },
          },
        });
      }
      if (url === '/inventory/stock') {
        return Promise.resolve({
          data: {
            data: {
              items: [
                {
                  id: 'p1',
                  name: 'Label Printer',
                  sku: 'LP-01',
                  unit: 'pcs',
                  currentStock: 25,
                  minimumStockLevel: 5,
                  stockValue: 500,
                  stockStatus: 'in_stock',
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
          <InventoryPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Label Printer')).toBeInTheDocument();
    expect(screen.getByText('25')).toBeInTheDocument();
    expect(screen.getAllByText('₹500.00')).toHaveLength(2);
  });

  it('validates required fields on StockAdjustmentPage', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') return Promise.resolve(MANAGER_ME);
      if (url === '/products') return Promise.resolve({ data: { data: { products: [] } } });
      return Promise.resolve({ data: {} });
    });

    render(
      <MemoryRouter>
        <AuthProvider>
          <StockAdjustmentPage />
        </AuthProvider>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole('button', { name: /record adjustment/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/select a product/i);
    expect(api.post).not.toHaveBeenCalled();
  });
});
