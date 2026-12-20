import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GlobalSearch from '../shared/components/ui/GlobalSearch';
import api from '../shared/services/apiClient';

vi.mock('../shared/services/apiClient', () => ({
  default: { get: vi.fn() },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

describe('GlobalSearch Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('fetches grouped results, highlights match, and navigates with ArrowDown + Enter', async () => {
    api.get.mockResolvedValueOnce({
      data: {
        data: {
          groups: [
            {
              module: 'products',
              label: 'Products',
              items: [
                {
                  id: 'p1',
                  title: 'Barcode Scanner',
                  subtitle: 'SKU: BS-100',
                  path: '/products/p1',
                },
              ],
            },
          ],
        },
      },
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <Routes>
          <Route path="/" element={<GlobalSearch />} />
          <Route path="/products/p1" element={<div>Product Detail Page</div>} />
        </Routes>
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /global search/i });
    fireEvent.change(input, { target: { value: 'Scanner' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/search', {
        params: { q: 'Scanner', type: 'all', page: 1, limit: 5 },
      });
    });

    expect(await screen.findByText('Products')).toBeInTheDocument();
    expect(screen.getByText('Scanner', { selector: 'mark' })).toBeInTheDocument();

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(await screen.findByText('Product Detail Page')).toBeInTheDocument();
  });

  it('focuses on Ctrl+K and closes on Escape', async () => {
    render(
      <MemoryRouter>
        <GlobalSearch />
      </MemoryRouter>
    );

    const input = screen.getByRole('combobox', { name: /global search/i });
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    expect(document.activeElement).toBe(input);

    fireEvent.keyDown(input, { key: 'Escape' });
    expect(document.activeElement).not.toBe(input);
  });
});
