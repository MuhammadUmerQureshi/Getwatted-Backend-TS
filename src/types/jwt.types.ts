import { JWTPayload } from 'jose';

export type UserRole = 'super_admin' | 'admin' | 'manager' | 'driver';

export const KNOWN_ROLES: readonly UserRole[] = [
  'super_admin',
  'admin',
  'manager',
  'driver',
];

export interface CsmsJwtPayload extends JWTPayload {
  user_role: UserRole;
  company_id?: number;
  sub: string;
  email?: string;
}
