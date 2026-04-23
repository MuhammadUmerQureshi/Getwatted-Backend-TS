const siteObject = {
    type: 'object',
    properties: {
        site_id: { type: 'integer' },
        site_company_id: { type: 'integer' },
        site_enabled: { type: 'boolean' },
        site_name: { type: 'string' },
        site_group_id: { type: 'integer' },
        site_address: { type: 'string', nullable: true },
        site_city: { type: 'string', nullable: true },
        site_region: { type: 'string', nullable: true },
        site_country: { type: 'string', nullable: true },
        site_zip_code: { type: 'string', nullable: true },
        site_latitude: { type: 'string', nullable: true },
        site_longitude: { type: 'string', nullable: true },
        site_tax_rate: { type: 'string', nullable: true },
        site_contact_name: { type: 'string', nullable: true },
        site_contact_phone: { type: 'string', nullable: true },
        site_contact_email: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        sites_group_name: { type: 'string' },
    },
};

const apiResponse = (dataSchema: object) => ({
    type: 'object',
    properties: {
        message: { type: 'string' },
        request_id: { type: 'string' },
        data: dataSchema,
    },
});

const idParam = {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
};

const requestBody = (bodySchema: object) => ({
    type: 'object',
    required: ['request_body'],
    properties: {
        message: { type: 'string' },
        request_info: { type: 'object' },
        request_body: bodySchema,
    },
});

const security = [{ bearerAuth: [] }];

export const listSitesSchema = {
    tags: ['Sites'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: siteObject }),
    },
};

export const getSiteByIdSchema = {
    tags: ['Sites'],
    security,
    params: idParam,
    response: {
        200: apiResponse(siteObject),
    },
};

export const createSiteSchema = {
    tags: ['Sites'],
    security,
    body: requestBody({
        type: 'object',
        required: ['site_name', 'site_group_id'],
        properties: {
            site_name: { type: 'string', minLength: 1 },
            site_group_id: { type: 'integer' },
            site_company_id: { type: 'integer' },
            site_enabled: { type: 'boolean' },
            site_address: { type: 'string' },
            site_city: { type: 'string' },
            site_region: { type: 'string' },
            site_country: { type: 'string' },
            site_zip_code: { type: 'string' },
            site_latitude: { type: 'number' },
            site_longitude: { type: 'number' },
            site_tax_rate: { type: 'number' },
            site_contact_name: { type: 'string' },
            site_contact_phone: { type: 'string' },
            site_contact_email: { type: 'string', format: 'email' },
        },
    }),
    response: {
        201: apiResponse(siteObject),
    },
};

export const updateSiteSchema = {
    tags: ['Sites'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            site_name: { type: 'string', minLength: 1 },
            site_group_id: { type: 'integer' },
            site_company_id: { type: 'integer' },
            site_enabled: { type: 'boolean' },
            site_address: { type: 'string' },
            site_city: { type: 'string' },
            site_region: { type: 'string' },
            site_country: { type: 'string' },
            site_zip_code: { type: 'string' },
            site_latitude: { type: 'number' },
            site_longitude: { type: 'number' },
            site_tax_rate: { type: 'number' },
            site_contact_name: { type: 'string' },
            site_contact_phone: { type: 'string' },
            site_contact_email: { type: 'string', format: 'email' },
        },
    }),
    response: {
        200: apiResponse(siteObject),
    },
};

export const deleteSiteSchema = {
    tags: ['Sites'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};