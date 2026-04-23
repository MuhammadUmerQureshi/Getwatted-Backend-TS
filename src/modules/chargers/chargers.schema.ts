const chargerObject = {
    type: 'object',
    properties: {
        charger_id: { type: 'integer' },
        charger_company_id: { type: 'integer' },
        charger_site_id: { type: 'integer' },
        charger_name: { type: 'string' },
        charger_latitude: { type: 'number', nullable: true },
        charger_longitude: { type: 'number', nullable: true },
        charger_brand: { type: 'string', nullable: true },
        charger_model: { type: 'string', nullable: true },
        charger_type: { type: 'string', nullable: true },
        charger_serial: { type: 'string', nullable: true },
        charger_meter: { type: 'string', nullable: true },
        charger_meter_serial: { type: 'string', nullable: true },
        charger_pincode: { type: 'string', nullable: true },
        charger_ws_url: { type: 'string', nullable: true },
        charger_iccid: { type: 'string', nullable: true },
        charger_availability: { type: 'boolean' },
        charger_is_online: { type: 'boolean' },
        charger_enabled: { type: 'boolean' },
        charger_access_type: { type: 'string', nullable: true },
        charger_active_24x7: { type: 'boolean' },
        charger_mon_from: { type: 'string', nullable: true },
        charger_mon_to: { type: 'string', nullable: true },
        charger_tue_from: { type: 'string', nullable: true },
        charger_tue_to: { type: 'string', nullable: true },
        charger_wed_from: { type: 'string', nullable: true },
        charger_wed_to: { type: 'string', nullable: true },
        charger_thu_from: { type: 'string', nullable: true },
        charger_thu_to: { type: 'string', nullable: true },
        charger_fri_from: { type: 'string', nullable: true },
        charger_fri_to: { type: 'string', nullable: true },
        charger_sat_from: { type: 'string', nullable: true },
        charger_sat_to: { type: 'string', nullable: true },
        charger_sun_from: { type: 'string', nullable: true },
        charger_sun_to: { type: 'string', nullable: true },
        charger_last_conn: { type: 'string', nullable: true },
        charger_last_disconn: { type: 'string', nullable: true },
        charger_last_heartbeat: { type: 'string', nullable: true },
        charger_photo: { type: 'string', nullable: true },
        charger_firmware_version: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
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

const compositeParams = {
    type: 'object',
    required: ['site_id', 'charger_id'],
    properties: {
        site_id: { type: 'integer' },
        charger_id: { type: 'integer' },
    },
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

export const listChargersSchema = {
    tags: ['Chargers'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: chargerObject }),
    },
};

export const getChargerByIdSchema = {
    tags: ['Chargers'],
    security,
    params: compositeParams,
    response: {
        200: apiResponse(chargerObject),
    },
};

export const createChargerSchema = {
    tags: ['Chargers'],
    security,
    body: requestBody({
        type: 'object',
        required: ['charger_id', 'charger_site_id', 'charger_name'],
        properties: {
            charger_id: { type: 'integer' },
            charger_site_id: { type: 'integer' },
            charger_company_id: { type: 'integer' },
            charger_name: { type: 'string' },
            charger_latitude: { type: 'number' },
            charger_longitude: { type: 'number' },
            charger_brand: { type: 'string' },
            charger_model: { type: 'string' },
            charger_type: { type: 'string' },
            charger_serial: { type: 'string' },
            charger_meter: { type: 'string' },
            charger_meter_serial: { type: 'string' },
            charger_pincode: { type: 'string' },
            charger_ws_url: { type: 'string' },
            charger_iccid: { type: 'string' },
            charger_availability: { type: 'boolean' },
            charger_enabled: { type: 'boolean' },
            charger_access_type: { type: 'string' },
            charger_active_24x7: { type: 'boolean' },
            charger_mon_from: { type: 'string' }, charger_mon_to: { type: 'string' },
            charger_tue_from: { type: 'string' }, charger_tue_to: { type: 'string' },
            charger_wed_from: { type: 'string' }, charger_wed_to: { type: 'string' },
            charger_thu_from: { type: 'string' }, charger_thu_to: { type: 'string' },
            charger_fri_from: { type: 'string' }, charger_fri_to: { type: 'string' },
            charger_sat_from: { type: 'string' }, charger_sat_to: { type: 'string' },
            charger_sun_from: { type: 'string' }, charger_sun_to: { type: 'string' },
            charger_photo: { type: 'string' },
            charger_firmware_version: { type: 'string' },
        },
    }),
    response: {
        201: apiResponse(chargerObject),
    },
};

export const updateChargerSchema = {
    tags: ['Chargers'],
    security,
    params: compositeParams,
    body: requestBody({
        type: 'object',
        properties: {
            charger_name: { type: 'string' },
            charger_company_id: { type: 'integer' },
            charger_latitude: { type: 'number' },
            charger_longitude: { type: 'number' },
            charger_brand: { type: 'string' },
            charger_model: { type: 'string' },
            charger_type: { type: 'string' },
            charger_serial: { type: 'string' },
            charger_meter: { type: 'string' },
            charger_meter_serial: { type: 'string' },
            charger_pincode: { type: 'string' },
            charger_ws_url: { type: 'string' },
            charger_iccid: { type: 'string' },
            charger_availability: { type: 'boolean' },
            charger_enabled: { type: 'boolean' },
            charger_access_type: { type: 'string' },
            charger_active_24x7: { type: 'boolean' },
            charger_mon_from: { type: 'string' }, charger_mon_to: { type: 'string' },
            charger_tue_from: { type: 'string' }, charger_tue_to: { type: 'string' },
            charger_wed_from: { type: 'string' }, charger_wed_to: { type: 'string' },
            charger_thu_from: { type: 'string' }, charger_thu_to: { type: 'string' },
            charger_fri_from: { type: 'string' }, charger_fri_to: { type: 'string' },
            charger_sat_from: { type: 'string' }, charger_sat_to: { type: 'string' },
            charger_sun_from: { type: 'string' }, charger_sun_to: { type: 'string' },
            charger_photo: { type: 'string' },
            charger_firmware_version: { type: 'string' },
        },
    }),
    response: {
        200: apiResponse(chargerObject),
    },
};

export const deleteChargerSchema = {
    tags: ['Chargers'],
    security,
    params: compositeParams,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};