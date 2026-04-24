export type UserRole = 'super_admin' | 'admin' | 'manager' | 'driver';

export interface JwtPayload {
    sub: string;
    user_role: UserRole;
    company_id: number | undefined; //resolved in response to test as superadmin's JWT doesn't have company_id claim.
    email: string;
    preferred_username: string;
    exp: number;
    iat: number;
    iss: string;
}