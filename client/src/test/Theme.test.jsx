import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { ThemeProvider, THEME_STORAGE_KEY } from '../app/providers/ThemeContext';
import { AuthProvider } from '../app/providers/AuthContext';
import TopBar from '../shared/components/ui/TopBar';

vi.mock('../shared/services/apiClient', () => ({
  default: { get: vi.fn().mockRejectedValue({ response: { status: 401 } }), post: vi.fn() },
  setStoredToken: vi.fn(),
  getStoredToken: vi.fn(),
  AUTH_TOKEN_KEY: 'ims_auth_token',
}));

function mockMatchMedia(prefersDark) {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: prefersDark,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
  }));
}

describe('Theme System (Light / Dark / System)', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    mockMatchMedia(false);
  });

  afterEach(() => {
    cleanup();
  });

  it('switches between light, dark, and system themes and persists preference', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <TopBar onToggleSidebar={() => {}} />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    const darkBtn = screen.getByRole('button', { name: /dark theme/i });
    const lightBtn = screen.getByRole('button', { name: /light theme/i });
    const systemBtn = screen.getByRole('button', { name: /system theme/i });

    // Switch to Dark
    fireEvent.click(darkBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');

    // Switch to Light
    fireEvent.click(lightBtn);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');

    // Switch back to System
    fireEvent.click(systemBtn);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('system');
    expect(systemBtn).toHaveAttribute('aria-pressed', 'true');
  });

  it('respects system dark preference when mode is system', () => {
    mockMatchMedia(true);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <TopBar onToggleSidebar={() => {}} />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('restores persisted dark theme from localStorage on mount', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    mockMatchMedia(false);

    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <TopBar onToggleSidebar={() => {}} />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );

    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });
});
