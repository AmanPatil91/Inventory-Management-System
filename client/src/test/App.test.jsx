import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthProvider } from '../app/providers/AuthContext';
import LoginPage from '../features/auth/pages/LoginPage';
import { Button, Input, Table, LoadingSpinner } from '../shared/components/ui/uiComponents';
import api from '../shared/services/apiClient';

vi.mock('../shared/services/apiClient', () => ({
  default: {
    get: vi.fn().mockRejectedValue({ response: { status: 401 } }),
    post: vi.fn(),
  },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

describe('Frontend foundation', () => {
  it('renders LoginPage form', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <LoginPage />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/auth/me');
    });
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders shared UI components cleanly', () => {
    render(
      <div>
        <Button>Save</Button>
        <Input label="SKU" placeholder="ABC-001" />
        <Table headers={['Name', 'Qty']} data={[{ id: 1, Name: 'Widget', Qty: 10 }]} />
        <LoadingSpinner />
      </div>
    );

    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
    expect(screen.getByLabelText('SKU')).toBeInTheDocument();
    expect(screen.getByText('Widget')).toBeInTheDocument();
    expect(screen.getByRole('status', { name: 'Loading' })).toBeInTheDocument();
  });
});
