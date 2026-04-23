export type UserRole = 'super_admin' | 'admin' | 'manager' | 'driver';

export interface JwtPayload {
    sub: string;
    user_role: UserRole;
    company_id: number | null;
    email: string;
    preferred_username: string;
    exp: number;
    iat: number;
    iss: string;
}