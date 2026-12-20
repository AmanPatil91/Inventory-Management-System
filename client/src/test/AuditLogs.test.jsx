import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuditLogsPage from '../features/audit-logs/pages/AuditLogsPage';
import api from '../shared/services/apiClient';

vi.mock('../shared/services/apiClient', () => ({
  default: { get: vi.fn() },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

describe('AuditLogsPage Frontend', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => cleanup());

  it('renders audit logs and opens details modal with previous/new diff', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          logs: [
            {
              id: 'log1',
              timestamp: '2026-12-20T12:00:00.000Z',
              userName: 'Alice Admin',
              userEmail: 'admin@example.com',
              module: 'products',
              action: 'UPDATE',
              entityName: 'Barcode Scanner',
              ipAddress: '127.0.0.1',
              description: 'Updated price for Barcode Scanner',
              previousValues: { sellingPrice: 40 },
              newValues: { sellingPrice: 50 },
            },
          ],
        },
        meta: { page: 1, totalPages: 1, total: 1 },
      },
    });

    render(
      <MemoryRouter>
        <AuditLogsPage />
      </MemoryRouter>
    );

    expect(await screen.findByText('Updated price for Barcode Scanner')).toBeInTheDocument();
    expect(screen.getByText('Alice Admin')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /view/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/previous values/i)).toBeInTheDocument();
    expect(screen.getByText(/new values/i)).toBeInTheDocument();
  });
});
