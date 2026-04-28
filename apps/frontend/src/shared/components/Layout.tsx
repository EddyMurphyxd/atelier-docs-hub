import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../auth/auth-context';
import { HeaderSearch } from './HeaderSearch';

function NavItem({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      className={({ isActive }) =>
        `px-3 py-1.5 text-sm font-medium rounded-md transition-colors ${
          isActive ? 'text-ink bg-sand' : 'text-ink-muted hover:text-ink'
        }`
      }
    >
      {label}
    </NavLink>
  );
}

export function Layout() {
  const { user, role, logout } = useAuth();
  const canCreate = role === 'CREATOR' || role === 'ADMIN';
  const isAdmin = role === 'ADMIN';

  return (
    <div className="min-h-screen flex flex-col">
      <header className="border-b border-line bg-canvas/95 backdrop-blur-sm sticky top-0 z-10 shadow-soft">
        <div className="w-full px-6 py-3 flex items-center gap-4">
          <Link to="/" className="font-serif text-2xl font-semibold tracking-wide text-ink shrink-0 hover:text-accent-deep transition-colors">
            Atelier
          </Link>
          <nav className="flex items-center gap-1 shrink-0">
            <NavItem to="/" label="Browse" />
            {canCreate && <NavItem to="/upload" label="Upload" />}
            <span className="mx-2 h-4 w-px bg-line" />
            <NavItem to="/settings/connect" label="Connect" />
            <NavItem to="/settings/api-keys" label="API Keys" />
            {isAdmin && (
              <>
                <span className="mx-2 h-4 w-px bg-line" />
                <NavItem to="/admin/users" label="Users" />
                <NavItem to="/admin/teams" label="Teams" />
              </>
            )}
          </nav>
          <div className="flex-1 flex justify-end px-4 min-w-0">
            <HeaderSearch />
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-ink">{user?.displayName}</div>
              <div className="text-[11px] uppercase tracking-label text-ink-muted">{role}</div>
            </div>
            <button onClick={logout} className="btn-ghost" aria-label="Sign out">
              Sign out
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 min-w-0 w-full">
        <Outlet />
      </main>
    </div>
  );
}
