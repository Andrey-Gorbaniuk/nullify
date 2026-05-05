import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../App';
import { Admin } from './Admin';

const fetchCurrentUser = vi.fn();
const fetchAdminUsers = vi.fn();
const updateAdminUserRole = vi.fn();
const logoutRequest = vi.fn();

vi.mock('../services/api', () => ({
  mockLogin: vi.fn(),
  mockRegister: vi.fn(),
  mockFetchGallery: vi.fn(),
  updateGalleryImage: vi.fn(),
  deleteGalleryImage: vi.fn(),
  downloadGalleryImage: vi.fn(),
  checkPasswordRisk: vi.fn(),
  mockUpload: vi.fn(),
  fetchCurrentUser: () => fetchCurrentUser(),
  logoutRequest: () => logoutRequest(),
  fetchAdminUsers: () => fetchAdminUsers(),
  updateAdminUserRole: (id: string | number, role: 'user' | 'admin') => updateAdminUserRole(id, role),
}));

const createToken = (email: string, role: 'user' | 'admin') => {
  const payload = btoa(JSON.stringify({ sub: email, role })).replace(/\+/g, '-').replace(/\//g, '_');
  return `header.${payload}.signature`;
};

const renderAdmin = () =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/admin']}>
        <Admin />
      </MemoryRouter>
    </AuthProvider>
  );

describe('Admin page', () => {
  it('loads users and updates a user role', async () => {
    localStorage.setItem('nullify_access_token', createToken('admin@example.com', 'admin'));
    fetchCurrentUser.mockResolvedValue({
      id: 1,
      email: 'admin@example.com',
      role: 'admin',
      created_at: '2026-01-01T10:00:00Z',
    });
    fetchAdminUsers.mockResolvedValue([
      { id: 1, email: 'admin@example.com', role: 'admin', created_at: '2026-01-01T10:00:00Z' },
      { id: 2, email: 'user@example.com', role: 'user', created_at: '2026-01-02T10:00:00Z' },
    ]);
    updateAdminUserRole.mockResolvedValue({
      id: 2,
      email: 'user@example.com',
      role: 'admin',
      created_at: '2026-01-02T10:00:00Z',
    });

    renderAdmin();

    await waitFor(() => expect(fetchAdminUsers).toHaveBeenCalled());
    expect(await screen.findByText('user@example.com')).toBeInTheDocument();

    const adminButtons = screen.getAllByRole('button', { name: 'Admin' });
    await userEvent.click(adminButtons[1]);

    await waitFor(() => expect(updateAdminUserRole).toHaveBeenCalledWith(2, 'admin'));
  });
});
