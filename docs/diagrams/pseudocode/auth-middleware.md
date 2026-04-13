# Auth Middleware — Pseudocode

## verifyToken

```
function verifyToken(request, reply):
  auth = request.headers.authorization
  if not auth or not auth.startsWith("Bearer "):
    throw UnauthorizedError("Missing or malformed Authorization header")

  token = auth.slice(7)

  try:
    payload = jwtVerify(token, JWKS, { issuer: keycloakIssuerUrl })
  catch:
    throw UnauthorizedError("Invalid or expired token")

  if payload.user_role not in KNOWN_ROLES:
    throw UnauthorizedError("Unknown role claim")

  if payload.user_role != "super_admin" and payload.company_id is null:
    throw UnauthorizedError("Missing company_id for tenant role")

  request.user = payload
```

## TypeScript sketch

```typescript
const verifyToken = async (request: FastifyRequest): Promise<void> => {
  const auth = request.headers.authorization;
  if (!auth?.startsWith('Bearer ')) throw new UnauthorizedError('...');

  const { payload } = await jwtVerify(auth.slice(7), JWKS, {
    issuer: `${env.keycloak.url}/realms/${env.keycloak.realm}`,
  });

  const csms = payload as unknown as CsmsJwtPayload;
  if (!KNOWN_ROLES.includes(csms.user_role)) throw new UnauthorizedError('...');

  request.user = csms;
};
```
