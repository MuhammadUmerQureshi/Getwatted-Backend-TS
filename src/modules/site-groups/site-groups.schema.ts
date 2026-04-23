const siteGroupObject = {
    type: 'object',
    properties: {
        sites_group_id: { type: 'integer' },
        sites_group_company_id: { type: 'integer' },
        sites_group_name: { type: 'string' },
        sites_group_enabled: { type: 'boolean' },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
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

export const listSiteGroupsSchema = {
    tags: ['Site Groups'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: siteGroupObject }),
    },
};

export const getSiteGroupByIdSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    response: {
        200: apiResponse(siteGroupObject),
    },
};

export const createSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    body: requestBody({
        type: 'object',
        required: ['sites_group_name'],
        properties: {
            sites_group_name: { type: 'string', minLength: 1 },
            sites_group_enabled: { type: 'boolean' },
            sites_group_company_id: { type: 'integer' },
        },
    }),
    response: {
        201: apiResponse(siteGroupObject),
    },
};

export const updateSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            sites_group_name: { type: 'string', minLength: 1 },
            sites_group_enabled: { type: 'boolean' },
            sites_group_company_id: { type: 'integer' },
        },
    }),
    response: {
        200: apiResponse(siteGroupObject),
    },
};

export const deleteSiteGroupSchema = {
    tags: ['Site Groups'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};