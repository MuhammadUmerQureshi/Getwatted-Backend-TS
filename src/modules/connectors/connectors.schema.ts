const connectorObject = {
    type: 'object',
    properties: {
        connector_id: { type: 'integer' },
        connector_company_id: { type: 'integer' },
        connector_site_id: { type: 'integer' },
        connector_charger_id: { type: 'integer' },
        connector_type: { type: 'string', nullable: true },
        connector_enabled: { type: 'boolean' },
        connector_status: { type: 'string', nullable: true },
        connector_max_volt: { type: 'number', nullable: true },
        connector_max_amp: { type: 'number', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        charger_name: { type: 'string' },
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
    required: ['site_id', 'charger_id', 'connector_id'],
    properties: {
        site_id: { type: 'integer' },
        charger_id: { type: 'integer' },
        connector_id: { type: 'integer' },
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

export const listConnectorsSchema = {
    tags: ['Connectors'],
    security,
    response: {
        200: apiResponse({ type: 'array', items: connectorObject }),
    },
};

export const getConnectorByIdSchema = {
    tags: ['Connectors'],
    security,
    params: compositeParams,
    response: {
        200: apiResponse(connectorObject),
    },
};

export const createConnectorSchema = {
    tags: ['Connectors'],
    security,
    body: requestBody({
        type: 'object',
        required: ['connector_id', 'connector_charger_id', 'connector_site_id'],
        properties: {
            connector_id: { type: 'integer' },
            connector_charger_id: { type: 'integer' },
            connector_site_id: { type: 'integer' },
            connector_company_id: { type: 'integer' },
            connector_type: { type: 'string' },
            connector_enabled: { type: 'boolean' },
            connector_status: { type: 'string' },
            connector_max_volt: { type: 'number' },
            connector_max_amp: { type: 'number' },
        },
    }),
    response: {
        201: apiResponse(connectorObject),
    },
};

export const updateConnectorSchema = {
    tags: ['Connectors'],
    security,
    params: compositeParams,
    body: requestBody({
        type: 'object',
        properties: {
            connector_type: { type: 'string' },
            connector_enabled: { type: 'boolean' },
            connector_status: { type: 'string' },
            connector_max_volt: { type: 'number' },
            connector_max_amp: { type: 'number' },
        },
    }),
    response: {
        200: apiResponse(connectorObject),
    },
};

export const deleteConnectorSchema = {
    tags: ['Connectors'],
    security,
    params: compositeParams,
    response: {
        200: apiResponse({ type: 'object' }),
    },
};