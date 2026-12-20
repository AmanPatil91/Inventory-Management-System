import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '../app/providers/AuthContext';
import ProtectedRoute from '../app/router/ProtectedRoute';
import LoginPage from '../features/auth/pages/LoginPage';
import Sidebar from '../shared/components/ui/Sidebar';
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

function renderWithAuth(ui, { initialEntries = ['/'] } = {}) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthProvider>{ui}</AuthProvider>
    </MemoryRouter>
  );
}

describe('Frontend Authentication & RBAC', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('redirects unauthenticated users to /login', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } });

    renderWithAuth(
      <Routes>
        <Route path="/login" element={<div>Login Screen</div>} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <div>Private Dashboard</div>
            </ProtectedRoute>
          }
        />
      </Routes>
    );

    await waitFor(() => {
      expect(screen.getByText('Login Screen')).toBeInTheDocument();
    });
  });

  it('shows validation errors on empty LoginPage submit', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } });

    renderWithAuth(<LoginPage />, { initialEntries: ['/login'] });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/valid email address/i)).toBeInTheDocument();
    expect(screen.getByText(/password is required/i)).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('shows error message when login credentials are invalid', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 401 } });
    api.post.mockRejectedValueOnce({
      response: { data: { message: 'Invalid email or password' } },
    });

    renderWithAuth(<LoginPage />, { initialEntries: ['/login'] });

    await waitFor(() => {
      expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/email/i), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText(/password/i), { target: { value: 'wrongpass' } });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('blocks access when authenticated user lacks required permission', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          user: { id: '1', name: 'Staff User', email: 'staff@example.com', role: 'staff' },
          permissions: [PERMISSIONS.DASHBOARD_VIEW],
        },
      },
    });

    renderWithAuth(
      <ProtectedRoute requiredPermission={PERMISSIONS.REPORTS_VIEW}>
        <div>Reports Content</div>
      </ProtectedRoute>
    );

    expect(await screen.findByText('Access Denied')).toBeInTheDocument();
    expect(screen.queryByText('Reports Content')).not.toBeInTheDocument();
  });

  it('filters Sidebar links according to user role and permissions', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          user: { id: '1', name: 'Staff User', email: 'staff@example.com', role: 'staff' },
          permissions: [PERMISSIONS.DASHBOARD_VIEW, PERMISSIONS.PRODUCTS_VIEW],
        },
      },
    });

    renderWithAuth(<Sidebar isOpen onToggle={() => {}} />);

    expect(await screen.findByText('Dashboard')).toBeInTheDocument();
    expect(screen.getByText('Products')).toBeInTheDocument();
    expect(screen.queryByText('Reports')).not.toBeInTheDocument();
    expect(screen.queryByText('Users')).not.toBeInTheDocument();
  });
});
