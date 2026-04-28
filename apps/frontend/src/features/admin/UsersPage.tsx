import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createUser, deactivateUser, listUsers } from './api';
import { PageHeader } from '../../shared/components/PageHeader';
import { Modal } from '../../shared/components/Modal';
import { CenteredPage } from '../../shared/components/CenteredPage';
import { useAuth } from '../../shared/auth/auth-context';
import type { Role } from '../../shared/types';

const ROLES: Role[] = ['CREATOR', 'REVIEWER', 'ADMIN'];

export function UsersPage() {
  const qc = useQueryClient();
  const { user: me } = useAuth();
  const [filter, setFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ email: '', displayName: '', password: '', role: 'CREATOR' as Role });
  const [error, setError] = useState<string | null>(null);

  const usersQ = useQuery({ queryKey: ['admin', 'users'], queryFn: () => listUsers() });

  const createMut = useMutation({
    mutationFn: () => createUser(form),
    onSuccess: () => {
      setModalOpen(false);
      setForm({ email: '', displayName: '', password: '', role: 'CREATOR' });
      qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : 'Could not create user.'),
  });

  const deactivateMut = useMutation({
    mutationFn: (id: string) => deactivateUser(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'users'] }),
  });

  const filtered = (usersQ.data?.items ?? []).filter((u) => {
    if (!filter) return true;
    const f = filter.toLowerCase();
    return u.email.toLowerCase().includes(f) || u.displayName.toLowerCase().includes(f);
  });

  return (
    <CenteredPage>
    <div className="py-8">
      <PageHeader
        eyebrow="Administration"
        title="Users"
        description="Manage who can sign in and what they can do."
        actions={
          <button onClick={() => setModalOpen(true)} className="btn-primary">
            Create user
          </button>
        }
      />

      <div className="mb-6">
        <input
          className="input max-w-sm"
          placeholder="Search by name or email"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      <div className="bg-surface rounded-lg shadow-soft overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left">
              <th className="label py-4 px-6 font-medium">Name</th>
              <th className="label py-4 px-6 font-medium">Email</th>
              <th className="label py-4 px-6 font-medium">Role</th>
              <th className="label py-4 px-6 font-medium">Status</th>
              <th className="label py-4 px-6 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((u) => (
              <tr key={u.id} className="border-t border-line hover:bg-sand/40 transition-colors">
                <td className="py-4 px-6 text-ink">{u.displayName}</td>
                <td className="py-4 px-6 text-ink-muted">{u.email}</td>
                <td className="py-4 px-6">
                  <span className="chip">{u.role.toLowerCase()}</span>
                </td>
                <td className="py-4 px-6">
                  <span className={u.status === 'INACTIVE' ? 'text-ink-faint' : 'text-sage'}>
                    {u.status?.toLowerCase() ?? 'active'}
                  </span>
                </td>
                <td className="py-4 px-6 text-right">
                  <button
                    onClick={() => deactivateMut.mutate(u.id)}
                    disabled={u.id === me?.id || u.status === 'INACTIVE' || deactivateMut.isPending}
                    className="btn-danger"
                    title={u.id === me?.id ? 'Cannot deactivate yourself' : undefined}
                  >
                    Deactivate
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="text-center text-ink-muted py-12">
                  No users match your search.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setError(null);
        }}
        title="Create user"
        footer={
          <>
            <button onClick={() => setModalOpen(false)} className="btn-ghost">
              Cancel
            </button>
            <button onClick={() => createMut.mutate()} disabled={createMut.isPending} className="btn-primary">
              {createMut.isPending ? 'Creating…' : 'Create'}
            </button>
          </>
        }
      >
        <div className="space-y-5">
          <div>
            <label className="label block mb-2">Email</label>
            <input
              className="input"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
          </div>
          <div>
            <label className="label block mb-2">Display name</label>
            <input
              className="input"
              value={form.displayName}
              onChange={(e) => setForm({ ...form, displayName: e.target.value })}
            />
          </div>
          <div>
            <label className="label block mb-2">Temporary password</label>
            <input
              className="input"
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
          </div>
          <div>
            <label className="label block mb-2">Role</label>
            <select
              className="input"
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value as Role })}
            >
              {ROLES.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </div>
          {error && <p className="text-sm text-terracotta">{error}</p>}
        </div>
      </Modal>
    </div>
    </CenteredPage>
  );
}
