import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../App';
import { Dashboard } from './Dashboard';

const mockFetchGallery = vi.fn();
const updateGalleryImage = vi.fn();
const deleteGalleryImage = vi.fn();
const downloadGalleryImage = vi.fn();
const fetchCurrentUser = vi.fn();
const logoutRequest = vi.fn();

vi.mock('../services/api', () => ({
  mockLogin: vi.fn(),
  mockRegister: vi.fn(),
  fetchCurrentUser: () => fetchCurrentUser(),
  logoutRequest: () => logoutRequest(),
  mockFetchGallery: (query: unknown) => mockFetchGallery(query),
  updateGalleryImage: (id: string | number, title: string) => updateGalleryImage(id, title),
  deleteGalleryImage: (id: string | number) => deleteGalleryImage(id),
  downloadGalleryImage: (image: unknown) => downloadGalleryImage(image),
  fetchAdminUsers: vi.fn(),
  updateAdminUserRole: vi.fn(),
}));

const createToken = (email: string) => {
  const payload = btoa(JSON.stringify({ sub: email })).replace(/\+/g, '-').replace(/\//g, '_');
  return `header.${payload}.signature`;
};

const renderDashboard = (initialEntry = '/dashboard') =>
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <Dashboard />
      </MemoryRouter>
    </AuthProvider>
  );

describe('Dashboard page', () => {
  it('loads authenticated gallery with query filters and toggles sort order', async () => {
    localStorage.setItem('nullify_access_token', createToken('owner@example.com'));
    fetchCurrentUser.mockResolvedValue({
      id: 1,
      email: 'owner@example.com',
      role: 'user',
      created_at: '2026-01-01T10:00:00Z',
    });
    mockFetchGallery.mockResolvedValue({
      items: [
        {
          id: 1,
          original_filename: 'old.jpg',
          title: 'Old document',
          processed_file_path: '/uploads/old.jpg',
          content_type: 'image/jpeg',
          file_size_bytes: 2048,
          created_at: '2026-01-01T10:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      page_size: 8,
      pages: 1,
    });

    renderDashboard('/dashboard?search=old&content_type=image%2Fjpeg');

    await waitFor(() => expect(mockFetchGallery).toHaveBeenCalledWith(
      expect.objectContaining({ search: 'old', content_type: 'image/jpeg' })
    ));
    expect(await screen.findByText('owner@example.com')).toBeInTheDocument();
    expect(screen.getByDisplayValue('old')).toBeInTheDocument();
    expect(screen.getByText('Old document')).toBeInTheDocument();
    expect(screen.getByText('2 KB')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Desc/i }));

    await waitFor(() => expect(mockFetchGallery).toHaveBeenLastCalledWith(
      expect.objectContaining({ sort_order: 'asc' })
    ));
  });

  it('renames a gallery item', async () => {
    localStorage.setItem('nullify_access_token', createToken('owner@example.com'));
    fetchCurrentUser.mockResolvedValue({
      id: 1,
      email: 'owner@example.com',
      role: 'user',
      created_at: '2026-01-01T10:00:00Z',
    });
    mockFetchGallery.mockResolvedValue({
      items: [
        {
          id: 7,
          original_filename: 'passport.jpg',
          title: 'passport',
          processed_file_path: '/uploads/passport.jpg',
          content_type: 'image/jpeg',
          file_size_bytes: 1024,
          created_at: '2026-01-01T10:00:00Z',
        },
      ],
      total: 1,
      page: 1,
      page_size: 8,
      pages: 1,
    });
    updateGalleryImage.mockResolvedValue({
      id: 7,
      original_filename: 'passport.jpg',
      title: 'Passport clean copy',
      processed_file_path: '/uploads/passport.jpg',
      content_type: 'image/jpeg',
      file_size_bytes: 1024,
      created_at: '2026-01-01T10:00:00Z',
    });

    renderDashboard();

    await screen.findByText('passport');
    await userEvent.click(screen.getByRole('button', { name: 'Edit title' }));
    await userEvent.clear(screen.getByLabelText('Image title'));
    await userEvent.type(screen.getByLabelText('Image title'), 'Passport clean copy');
    await userEvent.click(screen.getByRole('button', { name: 'Save title' }));

    await waitFor(() => expect(updateGalleryImage).toHaveBeenCalledWith(7, 'Passport clean copy'));
    expect(await screen.findByText('Passport clean copy')).toBeInTheDocument();
  });
});
