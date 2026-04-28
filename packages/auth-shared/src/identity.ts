export interface Identity {
  userId: string;
  role: 'ADMIN' | 'CREATOR' | 'REVIEWER';
  jti: string;
}
