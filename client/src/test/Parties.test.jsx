import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../app/providers/AuthContext';
import PartyForm from '../shared/components/ui/PartyForm';
import SuppliersPage from '../features/suppliers/pages/SuppliersPage';
import api from '../shared/services/apiClient';
import { PERMISSIONS } from '../shared/utils/permissions';

vi.mock('../shared/services/apiClient', () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

describe('Party Management Frontend', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('validates required name and email in PartyForm', () => {
    const onSubmit = vi.fn();
    render(<PartyForm partyType="supplier" onSubmit={onSubmit} />);

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'bad-email' } });
    fireEvent.click(screen.getByRole('button', { name: /save/i }));

    expect(screen.getByText(/at least 2 characters/i)).toBeInTheDocument();
    expect(screen.getByText(/valid email/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('renders SuppliersPage with fetched suppliers', async () => {
    api.get.mockImplementation((url) => {
      if (url === '/auth/me') {
        return Promise.resolve({
          data: {
            data: {
              user: { id: 'm1', name: 'Manager', email: 'm@example.com', role: 'manager' },
              permissions: [PERMISSIONS.SUPPLIERS_VIEW, PERMISSIONS.SUPPLIERS_MANAGE],
            },
          },
        });
      }
      if (url === '/suppliers') {
        return Promise.resolve({
          data: {
            data: {
              suppliers: [
                {
                  id: 's1',
                  name: 'Acme Supply',
                  companyName: 'Acme Corp',
                  phone: '555-0101',
                  outstandingPayableBalance: 250,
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
          <SuppliersPage />
        </AuthProvider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Acme Supply')).toBeInTheDocument();
    expect(screen.getByText('₹250.00')).toBeInTheDocument();
  });
});
