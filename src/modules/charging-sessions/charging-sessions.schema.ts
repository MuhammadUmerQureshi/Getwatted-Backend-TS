const chargingSessionObject = {
    type: 'object',
    properties: {
        charging_session_id: { type: 'integer' },
        charging_session_company_id: { type: 'integer' },
        charging_session_site_id: { type: 'integer' },
        charging_session_charger_id: { type: 'integer' },
        charging_session_connector_id: { type: 'integer' },
        charging_session_driver_id: { type: 'integer', nullable: true },
        charging_session_rfid_card: { type: 'string', nullable: true },
        charging_session_start_time: { type: 'string', nullable: true },
        charging_session_end_time: { type: 'string', nullable: true },
        charging_session_duration: { type: 'string', nullable: true },
        charging_session_stop_reason: { type: 'string', nullable: true },
        charging_session_status: { type: 'string', nullable: true },
        charging_session_energy_kwh: { type: 'number', nullable: true },
        charging_session_tariff_id: { type: 'integer', nullable: true },
        charging_session_cost: { type: 'number', nullable: true },
        charging_session_discount_id: { type: 'integer', nullable: true },
        charging_session_payment_amount: { type: 'number', nullable: true },
        charging_session_payment_status: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        charger_name: { type: 'string' },
        connector_type: { type: 'string', nullable: true },
        driver_user_id: { type: 'string', nullable: true },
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

export const listChargingSessionsSchema = {
    tags: ['Charging Sessions'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: chargingSessionObject }),
    },
};

export const getChargingSessionByIdSchema = {
    tags: ['Charging Sessions'],
    security,
    params: idParam,
    response: {
        200: apiResponse(chargingSessionObject),
    },
};

export const createChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    body: requestBody({
        type: 'object',
        required: ['charging_session_site_id', 'charging_session_charger_id', 'charging_session_connector_id'],
        properties: {
            charging_session_company_id: { type: 'integer' },
            charging_session_site_id: { type: 'integer' },
            charging_session_charger_id: { type: 'integer' },
            charging_session_connector_id: { type: 'integer' },
            charging_session_driver_id: { type: 'integer' },
            charging_session_rfid_card: { type: 'string' },
            charging_session_start_time: { type: 'string' },
            charging_session_end_time: { type: 'string' },
            charging_session_duration: { type: 'string' },
            charging_session_stop_reason: { type: 'string' },
            charging_session_status: { type: 'string' },
            charging_session_energy_kwh: { type: 'number' },
            charging_session_tariff_id: { type: 'integer' },
            charging_session_cost: { type: 'number' },
            charging_session_discount_id: { type: 'integer' },
            charging_session_payment_amount: { type: 'number' },
            charging_session_payment_status: { type: 'string' },
        },
    }),
    response: {
        201: apiResponse(chargingSessionObject),
    },
};

export const updateChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            charging_session_driver_id: { type: 'integer', nullable: true },
            charging_session_rfid_card: { type: 'string' },
            charging_session_start_time: { type: 'string' },
            charging_session_end_time: { type: 'string' },
            charging_session_duration: { type: 'string' },
            charging_session_stop_reason: { type: 'string' },
            charging_session_status: { type: 'string' },
            charging_session_energy_kwh: { type: 'number' },
            charging_session_tariff_id: { type: 'integer', nullable: true },
            charging_session_cost: { type: 'number' },
            charging_session_discount_id: { type: 'integer', nullable: true },
            charging_session_payment_amount: { type: 'number' },
            charging_session_payment_status: { type: 'string' },
        },
    }),
    response: {
        200: apiResponse(chargingSessionObject),
    },
};

export const deleteChargingSessionSchema = {
    tags: ['Charging Sessions'],
    security,
    params: idParam,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};