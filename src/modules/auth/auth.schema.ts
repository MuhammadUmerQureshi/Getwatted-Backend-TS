export const loginSchema = {
  tags: ['Auth'],
  summary: 'Login and get JWT',
  description: 'Authenticates with Keycloak using email and password. Returns an access token to use as a Bearer token on all protected endpoints.',
  body: {
    type: 'object',
    required: ['email', 'password'],
    properties: {
      email: { type: 'string', format: 'email' },
      password: { type: 'string', minLength: 1 },
    },
    additionalProperties: false,
  },
  response: {
    200: {
      type: 'object',
      properties: {
        access_token: { type: 'string' },
        refresh_token: { type: 'string' },
        expires_in: { type: 'integer' },
        token_type: { type: 'string' },
      },
    },
  },
  security: [], // public endpoint — no bearer token required
};
