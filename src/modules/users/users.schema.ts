const userObject = {
    type: 'object',
    properties: {
        user_id: { type: 'string' },
        user_role_id: { type: 'integer' },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
        user_email: { type: 'string', nullable: true },
        user_phone: { type: 'string', nullable: true },
        user_company_id: { type: 'integer', nullable: true },
        user_role_name: { type: 'string' },
        company_name: { type: 'string', nullable: true },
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
    properties: { id: { type: 'string' } },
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

export const listUsersSchema = {
    tags: ['Users'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: userObject }),
    },
};

export const getUserByIdSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    response: {
        200: apiResponse(userObject),
    },
};

export const createUserSchema = {
    tags: ['Users'],
    security,
    body: requestBody({
        type: 'object',
        required: ['user_role_id', 'user_email', 'password', 'user_company_id'],
        properties: {
            user_role_id: { type: 'integer' },
            user_first_name: { type: 'string' },
            user_last_name: { type: 'string' },
            user_email: { type: 'string', format: 'email' },
            user_phone: { type: 'string' },
            user_company_id: { type: 'integer' },
            password: { type: 'string', minLength: 8 },
        },
    }),
    response: {
        201: apiResponse(userObject),
    },
};

export const updateUserSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            user_role_id: { type: 'integer' },
            user_first_name: { type: 'string' },
            user_last_name: { type: 'string' },
            user_email: { type: 'string' },
            user_phone: { type: 'string' },
            user_company_id: { type: 'integer' },
        },
    }),
    response: {
        200: apiResponse(userObject),
    },
};

export const deleteUserSchema = {
    tags: ['Users'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};