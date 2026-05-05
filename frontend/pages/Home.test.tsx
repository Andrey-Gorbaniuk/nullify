import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import { AuthProvider } from '../App';
import { Home } from './Home';

const mockUpload = vi.fn();
const checkPasswordRisk = vi.fn();
const fetchCurrentUser = vi.fn();
const logoutRequest = vi.fn();

vi.mock('../services/api', () => ({
  mockLogin: vi.fn(),
  mockRegister: vi.fn(),
  fetchCurrentUser: () => fetchCurrentUser(),
  logoutRequest: () => logoutRequest(),
  mockUpload: (...args: unknown[]) => mockUpload(...args),
  checkPasswordRisk: (...args: unknown[]) => checkPasswordRisk(...args),
}));

const renderHome = () =>
  render(
    <AuthProvider>
      <MemoryRouter>
        <Home />
      </MemoryRouter>
    </AuthProvider>
  );

describe('Home page upload flow', () => {
  it('uploads a photo and shows the processed result actions', async () => {
    mockUpload.mockResolvedValue('/uploads/processed_face.jpg');
    renderHome();

    const file = new File(['image'], 'face.jpg', { type: 'image/jpeg' });
    await userEvent.upload(screen.getByLabelText('Upload photo'), file);

    await waitFor(() => expect(mockUpload).toHaveBeenCalledWith(file));
    expect(await screen.findByRole('button', { name: /Download/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New photo/i })).toBeInTheDocument();
  });

  it('checks password exposure through external privacy API', async () => {
    checkPasswordRisk.mockResolvedValue({
      exposed_count: 12,
      is_exposed: true,
      checked_prefix: '5BAA6',
      provider: 'Fake Provider',
    });
    renderHome();

    await userEvent.type(screen.getByLabelText('Password to check'), 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Check' }));

    await waitFor(() => expect(checkPasswordRisk).toHaveBeenCalledWith('password'));
    expect(await screen.findByText('Exposure found')).toBeInTheDocument();
    expect(screen.getByText(/12 times/)).toBeInTheDocument();
  });
});
