import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from '../features/authentication/LoginPage';
import { authApi } from '../services/auth-api';
import { loadGoogleIdentityServices } from '../services/google-gsi';
import { useAuthStore } from '../stores/auth-store';

vi.mock('../services/google-gsi', () => ({
  loadGoogleIdentityServices: vi.fn(() => Promise.reject(new Error('not needed'))),
}));

vi.mock('../services/auth-api', async () => {
  const actual = await vi.importActual<typeof import('../services/auth-api')>('../services/auth-api');
  return {
    ...actual,
    authApi: {
      ...actual.authApi,
      getGoogleConfig: vi.fn(),
      loginWithGoogle: vi.fn(),
      exchangeGoogleCode: vi.fn(),
    },
  };
});

function renderLogin(initialEntry = '/login') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/my-account" element={<div>Account Dashboard</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('GoogleSignInButton on LoginPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().clearSession();
  });

  it('shows setup notice when clicked while backend Google Sign-In is not configured', async () => {
    vi.mocked(authApi.getGoogleConfig).mockResolvedValue({
      enabled: false,
      client_id: null,
      android_client_id: null,
      redirect_enabled: false,
      gmail_only: false,
    });

    const user = userEvent.setup();
    renderLogin();

    const btn = await screen.findByRole('button', { name: /continue with google/i });
    await user.click(btn);

    expect(await screen.findByText(/GOOGLE_CLIENT_ID in backend\/\.env/i)).toBeInTheDocument();
  });

  it('exchanges a returned single-use google_code and establishes the customer session', async () => {
    vi.mocked(authApi.getGoogleConfig).mockResolvedValue({
      enabled: true,
      client_id: null,
      android_client_id: null,
      redirect_enabled: true,
      gmail_only: false,
    });
    vi.mocked(authApi.exchangeGoogleCode).mockResolvedValue({
      access_token: 'sanctum-google-token-1',
      token_type: 'Bearer',
      is_new_user: false,
      user: {
        id: 42,
        name: 'Sophea Chan',
        email: 'sophea@gmail.com',
        avatar_url: 'https://lh3.googleusercontent.com/a/test',
        auth_provider: 'google',
        has_google_linked: true,
        phone: null,
        user_type: 'customer',
        status: 'active',
        preferred_language: 'en',
        preferred_currency: 'USD',
      },
    });

    renderLogin('/login?google_code=opaque-one-time-code-123456');

    await waitFor(() => {
      expect(authApi.exchangeGoogleCode).toHaveBeenCalledWith('opaque-one-time-code-123456');
    });
    expect(await screen.findByText('Account Dashboard')).toBeInTheDocument();
    expect(useAuthStore.getState().accessToken).toBe('sanctum-google-token-1');
    expect(useAuthStore.getState().user?.email).toBe('sophea@gmail.com');
  });

  it('prefers server PKCE redirect without loading GIS popups when redirect_enabled is true', async () => {
    vi.mocked(authApi.getGoogleConfig).mockResolvedValue({
      enabled: true,
      client_id: 'web-client-123.apps.googleusercontent.com',
      android_client_id: null,
      redirect_enabled: true,
      gmail_only: false,
    });
    const buildSpy = vi
      .spyOn(authApi, 'buildGoogleRedirectUrl')
      .mockReturnValue('https://apinovatrend.lorndavid.online/api/v1/auth/google/redirect?platform=web');
    const assignSpy = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, assign: assignSpy },
    });

    try {
      const user = userEvent.setup();
      renderLogin();

      const btn = await screen.findByRole('button', { name: /continue with google/i });
      await waitFor(() => {
        expect(authApi.getGoogleConfig).toHaveBeenCalled();
      });
      expect(loadGoogleIdentityServices).not.toHaveBeenCalled();

      await user.click(btn);
      expect(buildSpy).toHaveBeenCalledWith(`${window.location.origin}/login`);
      expect(assignSpy).toHaveBeenCalledWith(
        'https://apinovatrend.lorndavid.online/api/v1/auth/google/redirect?platform=web'
      );
    } finally {
      Object.defineProperty(window, 'location', {
        configurable: true,
        value: originalLocation,
      });
    }
  });
});
