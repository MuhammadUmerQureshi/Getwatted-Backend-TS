const driverObject = {
    type: 'object',
    properties: {
        driver_id: { type: 'integer' },
        driver_user_id: { type: 'string' },
        driver_group_id: { type: 'integer', nullable: true },
        driver_notif_actions: { type: 'boolean' },
        driver_notif_payments: { type: 'boolean' },
        driver_notif_system: { type: 'boolean' },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
        user_email: { type: 'string', nullable: true },
        user_phone: { type: 'string', nullable: true },
        user_company_id: { type: 'integer', nullable: true },
        company_name: { type: 'string', nullable: true },
        drivers_group_name: { type: 'string', nullable: true },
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

export const listDriversSchema = {
    tags: ['Drivers'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: driverObject }),
    },
};

export const getDriverByIdSchema = {
    tags: ['Drivers'],
    security,
    params: idParam,
    response: {
        200: apiResponse(driverObject),
    },
};

export const updateDriverSchema = {
    tags: ['Drivers'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            driver_group_id: { type: 'integer', nullable: true },
            driver_notif_actions: { type: 'boolean' },
            driver_notif_payments: { type: 'boolean' },
            driver_notif_system: { type: 'boolean' },
        },
    }),
    response: {
        200: apiResponse(driverObject),
    },
};

export const deleteDriverSchema = {
    tags: ['Drivers'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};