const companyProperties = {
  company_id: { type: 'integer' },
  company_name: { type: 'string' },
  company_enabled: { type: 'boolean' },
  company_home_photo: { type: ['string', 'null'] },
  company_brand_colour: { type: ['string', 'null'] },
  company_brand_logo: { type: ['string', 'null'] },
  company_brand_favicon: { type: ['string', 'null'] },
  created_at: { type: 'string', format: 'date-time' },
  updated_at: { type: 'string', format: 'date-time' },
} as const;

const companyResponse = { type: 'object', properties: companyProperties } as const;

export const listCompaniesSchema = {
  tags: ['Companies'],
  summary: 'List companies',
  response: { 200: { type: 'array', items: companyResponse } },
};

export const getCompanySchema = {
  tags: ['Companies'],
  summary: 'Get company by ID',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 200: companyResponse },
};

export const createCompanySchema = {
  tags: ['Companies'],
  summary: 'Create a company',
  body: {
    type: 'object',
    required: ['company_name'],
    properties: {
      company_name: { type: 'string', minLength: 1, maxLength: 255 },
      company_enabled: { type: 'boolean' },
      company_home_photo: { type: 'string' },
      company_brand_colour: { type: 'string', maxLength: 50 },
      company_brand_logo: { type: 'string' },
      company_brand_favicon: { type: 'string' },
    },
    additionalProperties: false,
  },
  response: { 201: companyResponse },
};

export const updateCompanySchema = {
  tags: ['Companies'],
  summary: 'Update a company',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  body: {
    type: 'object',
    minProperties: 1,
    properties: {
      company_name: { type: 'string', minLength: 1, maxLength: 255 },
      company_enabled: { type: 'boolean' },
      company_home_photo: { type: 'string' },
      company_brand_colour: { type: 'string', maxLength: 50 },
      company_brand_logo: { type: 'string' },
      company_brand_favicon: { type: 'string' },
    },
    additionalProperties: false,
  },
  response: { 200: companyResponse },
};

export const deleteCompanySchema = {
  tags: ['Companies'],
  summary: 'Delete a company',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 204: { type: 'null' } },
};
