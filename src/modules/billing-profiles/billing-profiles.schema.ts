const billingProfileObject = {
    type: 'object',
    properties: {
        billing_profile_id: { type: 'integer' },
        billing_profile_user_id: { type: 'string' },
        billing_profile_stripe_cus_id: { type: 'string' },
        billing_profile_deleted_at: { type: 'string', nullable: true },
        created_at: { type: 'string' },
        updated_at: { type: 'string' },
        user_email: { type: 'string', nullable: true },
        user_first_name: { type: 'string', nullable: true },
        user_last_name: { type: 'string', nullable: true },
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

const security = [{ bearerAuth: [] }];

export const listBillingProfilesSchema = {
    tags: ['Billing Profiles'],
    security,
    response: { 200: apiResponse({ type: 'array', items: billingProfileObject }) },
};

export const getBillingProfileByIdSchema = {
    tags: ['Billing Profiles'],
    security,
    params: idParam,
    response: { 200: apiResponse(billingProfileObject) },
};

export const deleteBillingProfileSchema = {
    tags: ['Billing Profiles'],
    security,
    params: idParam,
    response: { 200: apiResponse({ type: 'object' }) },
};
