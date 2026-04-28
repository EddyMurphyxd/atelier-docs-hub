import { api } from '../../shared/api/client';
import type { Envelope, Grant, ShareableLink, User } from '../../shared/types';

export async function lookupUserByEmail(email: string): Promise<User | null> {
  try {
    const res = await api.get<Envelope<User>>(`/api/v1/admin/users?email=${encodeURIComponent(email)}`);
    return res.data;
  } catch {
    return null;
  }
}

export type LinkPreset = '1h' | '24h' | '7d' | 'custom';

export async function listGrants(contentId: string): Promise<Grant[]> {
  const res = await api.get<Envelope<Grant[]>>(`/api/v1/content/${contentId}/grants`);
  return res.data;
}

export async function createGrant(
  contentId: string,
  body: { granteeType: 'USER' | 'TEAM'; granteeId: string; expiresAt?: string },
): Promise<Grant> {
  const res = await api.post<Envelope<Grant>>(`/api/v1/content/${contentId}/grants`, body);
  return res.data;
}

export async function revokeGrant(contentId: string, grantId: string): Promise<void> {
  await api.delete(`/api/v1/content/${contentId}/grants/${grantId}`);
}

export async function listLinks(contentId: string): Promise<ShareableLink[]> {
  const res = await api.get<Envelope<ShareableLink[]>>(`/api/v1/content/${contentId}/links`);
  return res.data;
}

export async function createLink(
  contentId: string,
  preset: LinkPreset,
  expiresAt?: string,
): Promise<ShareableLink> {
  const res = await api.post<Envelope<ShareableLink>>(`/api/v1/content/${contentId}/links`, {
    preset,
    expiresAt,
  });
  return res.data;
}

export async function revokeLink(contentId: string, linkId: string): Promise<void> {
  await api.delete(`/api/v1/content/${contentId}/links/${linkId}`);
}
