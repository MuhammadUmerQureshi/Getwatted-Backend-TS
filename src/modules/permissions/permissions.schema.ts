const permissionObject = {
    type: 'object',
    properties: {
        permission_id: { type: 'integer' },
        resource_name: { type: 'string' },
        operation: { type: 'string', enum: ['create', 'read', 'update', 'delete'] },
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

export const listPermissionsSchema = {
    tags: ['Permissions'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: permissionObject }),
    },
};

export const getPermissionByIdSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    response: {
        200: apiResponse(permissionObject),
    },
};

export const createPermissionSchema = {
    tags: ['Permissions'],
    security,
    body: requestBody({
        type: 'object',
        required: ['resource_name', 'operation'],
        properties: {
            resource_name: { type: 'string', minLength: 1 },
            operation: { type: 'string', enum: ['create', 'read', 'update', 'delete'] },
        },
    }),
    response: {
        201: apiResponse(permissionObject),
    },
};

export const updatePermissionSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            resource_name: { type: 'string', minLength: 1 },
            operation: { type: 'string', enum: ['create', 'read', 'update', 'delete'] },
        },
    }),
    response: {
        200: apiResponse(permissionObject),
    },
};

export const deletePermissionSchema = {
    tags: ['Permissions'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};