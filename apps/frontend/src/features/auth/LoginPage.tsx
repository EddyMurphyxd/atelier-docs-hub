import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../../shared/auth/auth-context';
import { ApiError } from '../../shared/api/client';
import { loginRequest } from './api';

export function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    const next = searchParams.get('next') ?? '/';
    return <Navigate to={next} replace />;
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!email.includes('@')) return setError('Enter a valid email address.');
    if (password.length < 8) return setError('Password must be at least 8 characters.');

    setSubmitting(true);
    try {
      const result = await loginRequest(email, password);
      login(result.token, result.user);
      const next =
        sessionStorage.getItem('redirectAfterLogin') ??
        searchParams.get('next') ??
        '/';
      sessionStorage.removeItem('redirectAfterLogin');
      navigate(next, { replace: true });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.status === 401 ? 'Invalid email or password.' : 'Connection error, try again.');
      } else {
        setError('Connection error, try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-canvas px-6">
      <div className="w-full max-w-md">
        <div className="text-center mb-12">
          <div className="font-serif text-4xl font-semibold tracking-wide text-ink">Atelier</div>
          <p className="mt-3 text-ink-muted text-sm">A quiet place for your team's work.</p>
        </div>

        <form onSubmit={onSubmit} noValidate className="card space-y-6">
          <div>
            <label htmlFor="login-email" className="label block mb-2">Email</label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div>
            <label htmlFor="login-password" className="label block mb-2">Password</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              minLength={8}
            />
          </div>

          {error && (
            <div className="text-sm text-terracotta border-l-2 border-terracotta pl-3">{error}</div>
          )}

          <button type="submit" disabled={submitting} className="btn-primary w-full">
            {submitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  );
}
