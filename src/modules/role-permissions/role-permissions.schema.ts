const rolePermissionObject = {
    type: 'object',
    properties: {
        role_permission_id: { type: 'integer' },
        user_role_id: { type: 'integer' },
        permission_id: { type: 'integer' },
        user_role_name: { type: 'string' },
        permission_key: { type: 'string' },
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

export const listRolePermissionsSchema = {
    tags: ['Role Permissions'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: rolePermissionObject }),
    },
};

export const getRolePermissionByIdSchema = {
    tags: ['Role Permissions'],
    security,
    params: idParam,
    response: {
        200: apiResponse(rolePermissionObject),
    },
};

export const createRolePermissionSchema = {
    tags: ['Role Permissions'],
    security,
    body: requestBody({
        type: 'object',
        required: ['user_role_id', 'permission_id'],
        properties: {
            user_role_id: { type: 'integer' },
            permission_id: { type: 'integer' },
        },
    }),
    response: {
        201: apiResponse(rolePermissionObject),
    },
};

export const deleteRolePermissionSchema = {
    tags: ['Role Permissions'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};
