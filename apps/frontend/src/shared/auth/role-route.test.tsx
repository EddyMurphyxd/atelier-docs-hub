import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './auth-context.js';
import { RoleRoute } from './role-route.js';

function setToken(role: 'CREATOR' | 'REVIEWER' | 'ADMIN') {
  // Build a fake unsigned JWT (header.payload.sig) — only payload matters for jwt-decode
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(
    JSON.stringify({ sub: 'u1', email: 'u@e.com', role, exp: Math.floor(Date.now() / 1000) + 3600 }),
  );
  localStorage.setItem('token', `${header}.${payload}.sig`);
  localStorage.setItem(
    'user',
    JSON.stringify({ id: 'u1', email: 'u@e.com', displayName: 'U', role }),
  );
}

function renderAt(path: string, ui: React.ReactElement) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<div>Login Screen</div>} />
          <Route path="/" element={<div>Home</div>} />
          <Route path="/protected" element={ui} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
}

describe('RoleRoute', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
  });

  it('redirects unauthenticated users to /login', () => {
    renderAt(
      '/protected',
      <RoleRoute>
        <div>Secret</div>
      </RoleRoute>,
    );
    expect(screen.getByText('Login Screen')).toBeInTheDocument();
    expect(sessionStorage.getItem('redirectAfterLogin')).toBe('/protected');
  });

  it('renders children when authenticated and no role restriction', () => {
    setToken('REVIEWER');
    renderAt(
      '/protected',
      <RoleRoute>
        <div>Secret</div>
      </RoleRoute>,
    );
    expect(screen.getByText('Secret')).toBeInTheDocument();
  });

  it('redirects to / when role not in allowedRoles', () => {
    setToken('REVIEWER');
    renderAt(
      '/protected',
      <RoleRoute allowedRoles={['ADMIN']}>
        <div>Admin Only</div>
      </RoleRoute>,
    );
    expect(screen.getByText('Home')).toBeInTheDocument();
  });

  it('renders children when role matches allowedRoles', () => {
    setToken('ADMIN');
    renderAt(
      '/protected',
      <RoleRoute allowedRoles={['ADMIN']}>
        <div>Admin Only</div>
      </RoleRoute>,
    );
    expect(screen.getByText('Admin Only')).toBeInTheDocument();
  });
});
