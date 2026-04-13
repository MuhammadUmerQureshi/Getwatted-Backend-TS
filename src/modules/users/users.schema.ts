const userProperties = {
  user_id: { type: 'string', format: 'uuid' },
  user_role_id: { type: 'integer' },
  user_first_name: { type: ['string', 'null'] },
  user_last_name: { type: ['string', 'null'] },
  user_email: { type: ['string', 'null'] },
  user_phone: { type: ['string', 'null'] },
  user_company_id: { type: ['integer', 'null'] },
  created_at: { type: 'string', format: 'date-time' },
  updated_at: { type: 'string', format: 'date-time' },
} as const;

const userResponse = { type: 'object', properties: userProperties } as const;

export const listUsersSchema = {
  tags: ['Users'],
  summary: 'List users',
  response: { 200: { type: 'array', items: userResponse } },
};

export const getUserSchema = {
  tags: ['Users'],
  summary: 'Get user by ID',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string' } },
  },
  response: { 200: userResponse },
};

export const createUserSchema = {
  tags: ['Users'],
  summary: 'Create a user',
  body: {
    type: 'object',
    required: ['email', 'first_name', 'last_name', 'password', 'role_id'],
    properties: {
      email: { type: 'string', format: 'email' },
      first_name: { type: 'string', minLength: 1, maxLength: 100 },
      last_name: { type: 'string', minLength: 1, maxLength: 100 },
      password: { type: 'string', minLength: 8 },
      role_id: { type: 'integer' },
      phone: { type: 'string', maxLength: 50 },
      company_id: { type: 'integer' },
    },
    additionalProperties: false,
  },
  response: { 201: userResponse },
};

export const updateUserSchema = {
  tags: ['Users'],
  summary: 'Update a user',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string' } },
  },
  body: {
    type: 'object',
    minProperties: 1,
    properties: {
      first_name: { type: 'string', minLength: 1, maxLength: 100 },
      last_name: { type: 'string', minLength: 1, maxLength: 100 },
      phone: { type: 'string', maxLength: 50 },
      password: { type: 'string', minLength: 8 },
    },
    additionalProperties: false,
  },
  response: { 200: userResponse },
};

export const deleteUserSchema = {
  tags: ['Users'],
  summary: 'Delete a user',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'string' } },
  },
  response: { 204: { type: 'null' } },
};
