export interface Company {
  company_id: number;
  company_name: string;
  company_enabled: boolean;
  company_home_photo: string | null;
  company_brand_colour: string | null;
  company_brand_logo: string | null;
  company_brand_favicon: string | null;
  created_at: Date;
  updated_at: Date;
}

export interface CreateCompanyBody {
  company_name: string;
  company_enabled?: boolean;
  company_home_photo?: string;
  company_brand_colour?: string;
  company_brand_logo?: string;
  company_brand_favicon?: string;
}

export interface UpdateCompanyBody {
  company_name?: string;
  company_enabled?: boolean;
  company_home_photo?: string;
  company_brand_colour?: string;
  company_brand_logo?: string;
  company_brand_favicon?: string;
}
