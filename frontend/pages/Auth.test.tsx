import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../App';
import { Auth } from './Auth';

const mockLogin = vi.fn();
const mockRegister = vi.fn();
const fetchCurrentUser = vi.fn();
const logoutRequest = vi.fn();

vi.mock('../services/api', () => ({
  mockLogin: (...args: unknown[]) => mockLogin(...args),
  mockRegister: (...args: unknown[]) => mockRegister(...args),
  fetchCurrentUser: () => fetchCurrentUser(),
  logoutRequest: () => logoutRequest(),
}));

const renderAuth = (route = '/auth?mode=login') => {
  window.history.pushState({}, '', route);

  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[route]}>
        <Auth />
      </MemoryRouter>
    </AuthProvider>
  );
};

describe('Auth page', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    mockLogin.mockResolvedValue({
      token: 'token',
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      token_type: 'bearer',
      expires_in: 900,
      user: { id: 1, email: 'user@example.com', role: 'user', created_at: new Date().toISOString() },
    });
    mockRegister.mockResolvedValue({
      token: 'token',
      access_token: 'access-token',
      refresh_token: 'refresh-token',
      token_type: 'bearer',
      expires_in: 900,
      user: { id: 2, email: 'new@example.com', role: 'user', created_at: new Date().toISOString() },
    });
  });

  it('logs in and stores token', async () => {
    renderAuth('/auth?mode=login');

    await userEvent.type(screen.getByPlaceholderText('Email'), 'user@example.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'secret');
    await userEvent.click(screen.getAllByRole('button', { name: 'Log in' })[1]);

    await waitFor(() => expect(mockLogin).toHaveBeenCalledWith('user@example.com', 'secret'));
    expect(localStorage.getItem('nullify_access_token')).toBe('access-token');
    expect(localStorage.getItem('nullify_refresh_token')).toBe('refresh-token');
  });

  it('validates repeated password before registration request', async () => {
    renderAuth('/auth?mode=register');

    await userEvent.type(screen.getByPlaceholderText('Email'), 'new@example.com');
    await userEvent.type(screen.getByPlaceholderText('Password'), 'secret');
    await userEvent.type(screen.getByPlaceholderText('Retype password'), 'different');
    await userEvent.click(screen.getAllByRole('button', { name: 'Register' })[1]);

    expect(await screen.findByText('Passwords do not match')).toBeInTheDocument();
    expect(mockRegister).not.toHaveBeenCalled();
  });
});
