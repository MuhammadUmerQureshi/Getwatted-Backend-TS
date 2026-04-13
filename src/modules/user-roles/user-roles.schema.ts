const roleProps = {
  user_role_id: { type: 'integer' },
  user_role_name: { type: 'string' },
  user_role_level: { type: 'integer' },
  role_scope: { type: 'string', enum: ['system', 'tenant'] },
  created_at: { type: 'string', format: 'date-time' },
  updated_at: { type: 'string', format: 'date-time' },
} as const;

const roleResponse = { type: 'object', properties: roleProps } as const;

export const listUserRolesSchema = {
  tags: ['User Roles'],
  summary: 'List user roles',
  response: { 200: { type: 'array', items: roleResponse } },
};

export const getUserRoleSchema = {
  tags: ['User Roles'],
  summary: 'Get user role by ID',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 200: roleResponse },
};

export const createUserRoleSchema = {
  tags: ['User Roles'],
  summary: 'Create a user role',
  body: {
    type: 'object',
    required: ['user_role_name', 'user_role_level', 'role_scope'],
    properties: {
      user_role_name: { type: 'string', minLength: 1, maxLength: 255 },
      user_role_level: { type: 'integer', minimum: 1 },
      role_scope: { type: 'string', enum: ['system', 'tenant'] },
    },
    additionalProperties: false,
  },
  response: { 201: roleResponse },
};

export const updateUserRoleSchema = {
  tags: ['User Roles'],
  summary: 'Update a user role',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  body: {
    type: 'object',
    minProperties: 1,
    properties: {
      user_role_name: { type: 'string', minLength: 1, maxLength: 255 },
      user_role_level: { type: 'integer', minimum: 1 },
      role_scope: { type: 'string', enum: ['system', 'tenant'] },
    },
    additionalProperties: false,
  },
  response: { 200: roleResponse },
};

export const deleteUserRoleSchema = {
  tags: ['User Roles'],
  summary: 'Delete a user role',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 204: { type: 'null' } },
};
