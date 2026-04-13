const rpProps = {
  role_permission_id: { type: 'integer' },
  role_id: { type: 'integer' },
  permission_id: { type: 'integer' },
  user_role_name: { type: 'string' },
  permission_key: { type: 'string' },
} as const;

const rpResponse = { type: 'object', properties: rpProps } as const;

export const listRolePermissionsSchema = {
  tags: ['Role Permissions'],
  summary: 'List all role-permission assignments',
  response: { 200: { type: 'array', items: rpResponse } },
};

export const createRolePermissionSchema = {
  tags: ['Role Permissions'],
  summary: 'Assign a permission to a role',
  body: {
    type: 'object',
    required: ['role_id', 'permission_id'],
    properties: {
      role_id: { type: 'integer' },
      permission_id: { type: 'integer' },
    },
    additionalProperties: false,
  },
  response: { 201: rpResponse },
};

export const deleteRolePermissionSchema = {
  tags: ['Role Permissions'],
  summary: 'Remove a permission from a role',
  params: {
    type: 'object',
    required: ['id'],
    properties: { id: { type: 'integer' } },
  },
  response: { 204: { type: 'null' } },
};
