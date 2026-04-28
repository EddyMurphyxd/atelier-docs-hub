import { Navigate, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from './auth-context';
import type { Role } from '../types';

interface Props {
  children: ReactNode;
  allowedRoles?: Role[];
}

export function RoleRoute({ children, allowedRoles }: Props) {
  const { isAuthenticated, role } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    const redirectTo = `${location.pathname}${location.search}`;
    sessionStorage.setItem('redirectAfterLogin', redirectTo);
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && role && !allowedRoles.includes(role)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}
