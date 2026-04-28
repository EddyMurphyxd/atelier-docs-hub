import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './shared/auth/auth-context';
import { RoleRoute } from './shared/auth/role-route';
import { Layout } from './shared/components/Layout';
import { ToastProvider } from './shared/components/Toast';
import { SearchProvider } from './shared/search/search-context';
import { LoginPage } from './features/auth/LoginPage';
import { BrowsePage } from './features/content/BrowsePage';
import { ContentDetailPage } from './features/content/ContentDetailPage';
import { UploadPage } from './features/content/UploadPage';
import { UsersPage } from './features/admin/UsersPage';
import { TeamsPage } from './features/admin/TeamsPage';
import { APIKeysPage } from './features/settings/APIKeysPage';
import { ConnectPage } from './features/settings/ConnectPage';

function ShareRedirect() {
  const { token = '' } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const jwt = localStorage.getItem('token');
    if (!jwt) {
      navigate(`/login?next=${encodeURIComponent(`/s/${token}`)}`, { replace: true });
      return;
    }
    fetch(`/s/${token}/resolve`, {
      headers: { Authorization: `Bearer ${jwt}` },
    })
      .then(async (res) => {
        if (res.status === 401) {
          navigate(`/login?next=${encodeURIComponent(`/s/${token}`)}`, { replace: true });
          return;
        }
        if (!res.ok) throw new Error('expired');
        const body = await res.json() as { data: { contentId: string } };
        navigate(`/content/${body.data.contentId}`, { replace: true });
      })
      .catch(() => setError('This link is invalid or has expired.'));
  }, [token, navigate]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center text-ink-muted text-sm">{error}</div>
    );
  }
  return (
    <div className="min-h-screen flex items-center justify-center text-ink-muted text-sm">Resolving link…</div>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
  },
});

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <SearchProvider>
      <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/s/:token" element={<ShareRedirect />} />
            <Route
              element={
                <RoleRoute>
                  <Layout />
                </RoleRoute>
              }
            >
              <Route path="/" element={<BrowsePage />} />
              <Route path="/content/:id" element={<ContentDetailPage />} />
              <Route
                path="/upload"
                element={
                  <RoleRoute allowedRoles={['CREATOR', 'ADMIN']}>
                    <UploadPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/users"
                element={
                  <RoleRoute allowedRoles={['ADMIN']}>
                    <UsersPage />
                  </RoleRoute>
                }
              />
              <Route
                path="/admin/teams"
                element={
                  <RoleRoute allowedRoles={['ADMIN']}>
                    <TeamsPage />
                  </RoleRoute>
                }
              />
              <Route path="/settings/api-keys" element={<APIKeysPage />} />
              <Route path="/settings/connect" element={<ConnectPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      </ToastProvider>
      </SearchProvider>
    </QueryClientProvider>
  );
}
