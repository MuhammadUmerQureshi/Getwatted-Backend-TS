export interface User {
  user_id: string; // UUID = Keycloak sub
  user_role_id: number;
  user_first_name: string | null;
  user_last_name: string | null;
  user_email: string | null;
  user_phone: string | null;
  user_company_id: number | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateUserBody {
  email: string;
  first_name: string;
  last_name: string;
  password: string;
  role_id: number;
  phone?: string;
  company_id?: number;
}

export interface UpdateUserBody {
  first_name?: string;
  last_name?: string;
  phone?: string;
  password?: string;
}
