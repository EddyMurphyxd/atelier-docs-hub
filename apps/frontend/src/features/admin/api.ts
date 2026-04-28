import { api } from '../../shared/api/client';
import type { Envelope, Role, Team, User } from '../../shared/types';

interface Page<T> {
  data: T[];
  meta?: { nextCursor?: string | null };
}

export async function listUsers(cursor?: string): Promise<{ items: User[]; nextCursor: string | null }> {
  const qs = new URLSearchParams();
  if (cursor) qs.set('cursor', cursor);
  qs.set('limit', '50');
  const res = await api.get<Page<User>>(`/api/v1/admin/users?${qs.toString()}`);
  return { items: res.data, nextCursor: res.meta?.nextCursor ?? null };
}

export async function createUser(input: {
  email: string;
  password: string;
  role: Role;
  displayName: string;
}): Promise<User> {
  const res = await api.post<Envelope<User>>('/api/v1/admin/users', input);
  return res.data;
}

export async function deactivateUser(userId: string): Promise<void> {
  await api.delete(`/api/v1/admin/users/${userId}`);
}

export async function listTeams(cursor?: string): Promise<{ items: Team[]; nextCursor: string | null }> {
  const qs = new URLSearchParams();
  if (cursor) qs.set('cursor', cursor);
  qs.set('limit', '50');
  const res = await api.get<Page<Team>>(`/api/v1/admin/teams?${qs.toString()}`);
  return { items: res.data, nextCursor: res.meta?.nextCursor ?? null };
}

export async function createTeam(name: string, description?: string): Promise<Team> {
  const res = await api.post<Envelope<Team>>('/api/v1/admin/teams', { name, description });
  return res.data;
}

export async function addMember(teamId: string, email: string): Promise<void> {
  await api.post(`/api/v1/admin/teams/${teamId}/members`, { email });
}

export async function removeMember(teamId: string, email: string): Promise<void> {
  await api.delete(`/api/v1/admin/teams/${teamId}/members/${encodeURIComponent(email)}`);
}

export async function listTeamMembers(teamId: string): Promise<string[]> {
  const res = await api.get<{ data: string[] }>(`/api/v1/admin/teams/${teamId}/members`);
  return res.data;
}
