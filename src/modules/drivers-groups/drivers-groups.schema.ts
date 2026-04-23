const driverGroupObject = {
    type: 'object',
    properties: {
        drivers_group_id: { type: 'integer' },
        drivers_group_company_id: { type: 'integer' },
        drivers_group_name: { type: 'string' },
        drivers_group_enabled: { type: 'boolean' },
        drivers_group_tariff_id: { type: 'integer', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        tariffs_name: { type: 'string', nullable: true },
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

export const listDriverGroupsSchema = {
    tags: ['Driver Groups'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: driverGroupObject }),
    },
};

export const getDriverGroupByIdSchema = {
    tags: ['Driver Groups'],
    security,
    params: idParam,
    response: {
        200: apiResponse(driverGroupObject),
    },
};

export const createDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    body: requestBody({
        type: 'object',
        required: ['drivers_group_name'],
        properties: {
            drivers_group_name: { type: 'string', minLength: 1 },
            drivers_group_company_id: { type: 'integer' },
            drivers_group_enabled: { type: 'boolean' },
            drivers_group_tariff_id: { type: 'integer' },
        },
    }),
    response: {
        201: apiResponse(driverGroupObject),
    },
};

export const updateDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            drivers_group_name: { type: 'string', minLength: 1 },
            drivers_group_company_id: { type: 'integer' },
            drivers_group_enabled: { type: 'boolean' },
            drivers_group_tariff_id: { type: 'integer', nullable: true },
        },
    }),
    response: {
        200: apiResponse(driverGroupObject),
    },
};

export const deleteDriverGroupSchema = {
    tags: ['Driver Groups'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};