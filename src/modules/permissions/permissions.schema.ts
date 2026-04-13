const permProps = {
  permission_id: { type: 'integer' },
  resource_name: { type: 'string' },
  operation: { type: 'string' },
  permission_key: { type: 'string' },
} as const;

const permResponse = { type: 'object', properties: permProps } as const;

export const listPermissionsSchema = {
  tags: ['Permissions'],
  summary: 'List all permissions',
  response: { 200: { type: 'array', items: permResponse } },
};

export const getPermissionSchema = {
  tags: ['Permissions'],
  summary: 'Get permission by ID',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 200: permResponse },
};

export const createPermissionSchema = {
  tags: ['Permissions'],
  summary: 'Create a permission',
  body: {
    type: 'object',
    required: ['resource_name', 'operation', 'permission_key'],
    properties: {
      resource_name: { type: 'string', minLength: 1, maxLength: 50 },
      operation: { type: 'string', enum: ['create', 'read', 'update', 'delete'] },
      permission_key: { type: 'string', minLength: 1, maxLength: 100 },
    },
    additionalProperties: false,
  },
  response: { 201: permResponse },
};

export const updatePermissionSchema = {
  tags: ['Permissions'],
  summary: 'Update a permission',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  body: {
    type: 'object',
    minProperties: 1,
    properties: {
      resource_name: { type: 'string', minLength: 1, maxLength: 50 },
      operation: { type: 'string', enum: ['create', 'read', 'update', 'delete'] },
      permission_key: { type: 'string', minLength: 1, maxLength: 100 },
    },
    additionalProperties: false,
  },
  response: { 200: permResponse },
};

export const deletePermissionSchema = {
  tags: ['Permissions'],
  summary: 'Delete a permission',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 204: { type: 'null' } },
};
