const paymentMethodObject = {
    type: 'object',
    properties: {
        payment_method_id: { type: 'integer' },
        payment_method_profile_id: { type: 'integer' },
        payment_method_stripe_pm_id: { type: 'string' },
        payment_method_type: { type: 'string' },
        payment_method_brand: { type: 'string', nullable: true },
        payment_method_last4: { type: 'string', nullable: true },
        payment_method_exp_month: { type: 'integer', nullable: true },
        payment_method_exp_year: { type: 'integer', nullable: true },
        payment_method_fingerprint: { type: 'string', nullable: true },
        payment_method_is_default: { type: 'boolean' },
        payment_method_deleted_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        billing_profile_user_id: { type: 'string' },
        user_company_id: { type: 'integer', nullable: true },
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

export const listPaymentMethodsSchema = {
    tags: ['Payment Methods'],
    security,
    response: { 200: apiResponse({ type: 'array', items: paymentMethodObject }) },
};

export const getPaymentMethodByIdSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    response: { 200: apiResponse(paymentMethodObject) },
};

export const createPaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    body: requestBody({
        type: 'object',
        required: ['payment_method_stripe_pm_id'],
        properties: {
            payment_method_profile_id: { type: 'integer' },
            payment_method_stripe_pm_id: { type: 'string', minLength: 1 },
            payment_method_is_default: { type: 'boolean' },
        },
    }),
    response: { 201: apiResponse(paymentMethodObject) },
};

export const updatePaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    body: requestBody({
        type: 'object',
        properties: {
            payment_method_is_default: { type: 'boolean' },
        },
    }),
    response: { 200: apiResponse(paymentMethodObject) },
};

export const deletePaymentMethodSchema = {
    tags: ['Payment Methods'],
    security,
    params: idParam,
    response: { 200: apiResponse({ type: 'object' }) },
};
