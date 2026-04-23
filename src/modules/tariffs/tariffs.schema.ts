const tariffObject = {
    type: 'object',
    properties: {
        tariffs_id: { type: 'integer' },
        tariffs_company_id: { type: 'integer' },
        tariffs_enabled: { type: 'boolean' },
        tariffs_name: { type: 'string' },
        tariffs_type: { type: 'string', nullable: true },
        tariffs_per: { type: 'string', nullable: true },
        tariffs_rate_daytime: { type: 'string', nullable: true },
        tariffs_rate_nighttime: { type: 'string', nullable: true },
        tariffs_daytime_from: { type: 'string', nullable: true },
        tariffs_daytime_to: { type: 'string', nullable: true },
        tariffs_nighttime_from: { type: 'string', nullable: true },
        tariffs_nighttime_to: { type: 'string', nullable: true },
        tariffs_fixed_start_fee: { type: 'string', nullable: true },
        tariffs_idle_charging_fee: { type: 'string', nullable: true },
        tariffs_idle_apply_after_sec: { type: 'integer', nullable: true },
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

const tariffTypeEnum = ['time_based', 'energy_based', 'flat', 'hybrid'];
const tariffPerEnum = ['kwh', 'minute', 'hour', 'session'];

const security = [{ bearerAuth: [] }];

export const listTariffsSchema = {
    tags: ['Tariffs'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: tariffObject }),
    },
};

export const getTariffByIdSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    response: {
        200: apiResponse(tariffObject),
    },
};

export const createTariffSchema = {
    tags: ['Tariffs'],
    security,
    body: requestBody({
        type: 'object',
        required: ['tariffs_name'],
        properties: {
            tariffs_name: { type: 'string', minLength: 1 },
            tariffs_company_id: { type: 'integer' },
            tariffs_enabled: { type: 'boolean' },
            tariffs_type: { type: 'string', enum: tariffTypeEnum },
            tariffs_per: { type: 'string', enum: tariffPerEnum },
            tariffs_rate_daytime: { type: 'number' },
            tariffs_rate_nighttime: { type: 'number' },
            tariffs_daytime_from: { type: 'string' },
            tariffs_daytime_to: { type: 'string' },
            tariffs_nighttime_from: { type: 'string' },
            tariffs_nighttime_to: { type: 'string' },
            tariffs_fixed_start_fee: { type: 'number' },
            tariffs_idle_charging_fee: { type: 'number' },
            tariffs_idle_apply_after_sec: { type: 'integer' },
        },
    }),
    response: {
        201: apiResponse(tariffObject),
    },
};

export const updateTariffSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            tariffs_name: { type: 'string', minLength: 1 },
            tariffs_company_id: { type: 'integer' },
            tariffs_enabled: { type: 'boolean' },
            tariffs_type: { type: 'string', enum: tariffTypeEnum },
            tariffs_per: { type: 'string', enum: tariffPerEnum },
            tariffs_rate_daytime: { type: 'number' },
            tariffs_rate_nighttime: { type: 'number' },
            tariffs_daytime_from: { type: 'string' },
            tariffs_daytime_to: { type: 'string' },
            tariffs_nighttime_from: { type: 'string' },
            tariffs_nighttime_to: { type: 'string' },
            tariffs_fixed_start_fee: { type: 'number' },
            tariffs_idle_charging_fee: { type: 'number' },
            tariffs_idle_apply_after_sec: { type: 'integer' },
        },
    }),
    response: {
        200: apiResponse(tariffObject),
    },
};

export const deleteTariffSchema = {
    tags: ['Tariffs'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};