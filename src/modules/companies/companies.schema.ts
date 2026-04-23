const companyObject = {
    type: 'object',
    properties: {
        company_id: { type: 'integer' },
        company_name: { type: 'string' },
        company_enabled: { type: 'boolean' },
        company_home_photo: { type: 'string', nullable: true },
        company_brand_colour: { type: 'string', nullable: true },
        company_brand_logo: { type: 'string', nullable: true },
        company_brand_favicon: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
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

export const listCompaniesSchema = {
    tags: ['Companies'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: companyObject }),
    },
};

export const getCompanyByIdSchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    response: {
        200: apiResponse(companyObject),
    },
};

export const createCompanySchema = {
    tags: ['Companies'],
    security,
    body: requestBody({
        type: 'object',
        required: ['company_name'],
        properties: {
            company_name: { type: 'string', minLength: 1 },
            company_home_photo: { type: 'string' },
            company_brand_colour: { type: 'string' },
            company_brand_logo: { type: 'string' },
            company_brand_favicon: { type: 'string' },
        },
    }),
    response: {
        201: apiResponse(companyObject),
    },
};

export const updateCompanySchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            company_name: { type: 'string', minLength: 1 },
            company_enabled: { type: 'boolean' },
            company_home_photo: { type: 'string' },
            company_brand_colour: { type: 'string' },
            company_brand_logo: { type: 'string' },
            company_brand_favicon: { type: 'string' },
        },
    }),
    response: {
        200: apiResponse(companyObject),
    },
};

export const deleteCompanySchema = {
    tags: ['Companies'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};