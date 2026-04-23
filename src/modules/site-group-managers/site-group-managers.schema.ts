const siteGroupManagerObject = {
    type: 'object',
    properties: {
        sites_group_manager_id: { type: 'integer' },
        site_group_id: { type: 'integer' },
        manager_user_id: { type: 'string' },
        assigned_at: { type: 'string' },
        sites_group_manager_is_active: { type: 'boolean' },
        updated_at: { type: 'string' },
        sites_group_name: { type: 'string' },
        sites_group_company_id: { type: 'integer' },
        company_name: { type: 'string' },
        manager_first_name: { type: 'string', nullable: true },
        manager_last_name: { type: 'string', nullable: true },
        manager_email: { type: 'string', nullable: true },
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

export const listSiteGroupManagersSchema = {
    tags: ['Site Group Managers'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: siteGroupManagerObject }),
    },
};

export const getSiteGroupManagerByIdSchema = {
    tags: ['Site Group Managers'],
    security,
    params: idParam,
    response: {
        200: apiResponse(siteGroupManagerObject),
    },
};

export const createSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    body: requestBody({
        type: 'object',
        required: ['site_group_id', 'manager_user_id'],
        properties: {
            site_group_id: { type: 'integer' },
            manager_user_id: { type: 'string', format: 'uuid' },
            sites_group_manager_is_active: { type: 'boolean' },
        },
    }),
    response: {
        201: apiResponse(siteGroupManagerObject),
    },
};

export const updateSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        required: ['sites_group_manager_is_active'],
        properties: {
            sites_group_manager_is_active: { type: 'boolean' },
        },
    }),
    response: {
        200: apiResponse(siteGroupManagerObject),
    },
};

export const deleteSiteGroupManagerSchema = {
    tags: ['Site Group Managers'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};