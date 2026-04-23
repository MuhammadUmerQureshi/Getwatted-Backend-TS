const userRoleObject = {
    type: 'object',
    properties: {
        user_role_id: { type: 'integer' },
        user_role_name: { type: 'string' },
        user_role_level: { type: 'integer' },
        role_scope: { type: 'string', enum: ['system', 'tenant'] },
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

export const listUserRolesSchema = {
    tags: ['User Roles'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: userRoleObject }),
    },
};

export const getUserRoleByIdSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    response: {
        200: apiResponse(userRoleObject),
    },
};

export const createUserRoleSchema = {
    tags: ['User Roles'],
    security,
    body: requestBody({
        type: 'object',
        required: ['user_role_name', 'user_role_level', 'role_scope'],
        properties: {
            user_role_name: { type: 'string' },
            user_role_level: { type: 'integer' },
            role_scope: { type: 'string', enum: ['system', 'tenant'] },
        },
    }),
    response: {
        201: apiResponse(userRoleObject),
    },
};

export const updateUserRoleSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            user_role_name: { type: 'string' },
            user_role_level: { type: 'integer' },
            role_scope: { type: 'string', enum: ['system', 'tenant'] },
        },
    }),
    response: {
        200: apiResponse(userRoleObject),
    },
};

export const deleteUserRoleSchema = {
    tags: ['User Roles'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};