const paymentObject = {
    type: 'object',
    properties: {
        payment_id: { type: 'integer' },
        payment_driver_id: { type: 'integer', nullable: true },
        payment_company_id: { type: 'integer' },
        payment_site_id: { type: 'integer' },
        payment_charger_id: { type: 'integer' },
        payment_session_id: { type: 'integer', nullable: true },
        payment_profile_id: { type: 'integer' },
        payment_method_id: { type: 'integer', nullable: true },
        payment_amount_minor: { type: 'string' },
        payment_currency: { type: 'string' },
        payment_status: { type: 'string' },
        payment_stripe_intent_id: { type: 'string', nullable: true },
        payment_stripe_charge_id: { type: 'string', nullable: true },
        payment_idempotency_key: { type: 'string' },
        payment_failure_code: { type: 'string', nullable: true },
        payment_failure_message: { type: 'string', nullable: true },
        payment_next_action_type: { type: 'string', nullable: true },
        payment_receipt_url: { type: 'string', nullable: true },
        payment_charged_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        company_name: { type: 'string' },
        site_name: { type: 'string' },
        driver_user_id: { type: 'string', nullable: true },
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

const paymentStatusEnum = [
    'requires_payment_method', 'requires_confirmation', 'requires_action',
    'processing', 'requires_capture', 'canceled', 'succeeded', 'failed',
];

const security = [{ bearerAuth: [] }];

export const listPaymentsSchema = {
    tags: ['Payments'],
    security,
    response: { 200: apiResponse({ type: 'array', items: paymentObject }) },
};

export const getPaymentByIdSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    response: { 200: apiResponse(paymentObject) },
};

export const createPaymentSchema = {
    tags: ['Payments'],
    security,
    body: requestBody({
        type: 'object',
        required: ['payment_driver_id', 'payment_site_id', 'payment_charger_id', 'payment_method_id', 'payment_amount'],
        properties: {
            payment_driver_id: { type: 'integer' },
            payment_company_id: { type: 'integer' },
            payment_site_id: { type: 'integer' },
            payment_charger_id: { type: 'integer' },
            payment_session_id: { type: 'integer' },
            payment_method_id: { type: 'integer' },
            payment_amount: { type: 'number', exclusiveMinimum: 0 },
            payment_currency: { type: 'string', minLength: 3, maxLength: 3 },
        },
    }),
    response: { 201: apiResponse(paymentObject) },
};

export const updatePaymentSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            payment_status: { type: 'string', enum: paymentStatusEnum },
            payment_stripe_intent_id: { type: 'string' },
            payment_stripe_charge_id: { type: 'string' },
            payment_failure_code: { type: 'string' },
            payment_failure_message: { type: 'string' },
            payment_next_action_type: { type: 'string' },
            payment_receipt_url: { type: 'string' },
            payment_charged_at: { type: 'string' },
        },
    }),
    response: { 200: apiResponse(paymentObject) },
};

export const deletePaymentSchema = {
    tags: ['Payments'],
    security,
    params: idParam,
    response: { 200: apiResponse({ type: 'object' }) },
};
