# Permission Lookup — Pseudocode

## requirePermission(key)

```
function requirePermission(permissionKey):
  return async function(request, reply):
    role = request.user.user_role

    rows = db.query("""
      SELECT 1
      FROM   user_roles ur
      JOIN   role_permissions rp ON rp.role_id      = ur.user_role_id
      JOIN   permissions p        ON p.permission_id = rp.permission_id
      WHERE  ur.user_role_name = :role
        AND  p.permission_key  = :permissionKey
      LIMIT 1
    """, { role, permissionKey })

    if rows.length == 0:
      throw ForbiddenError("Role lacks permission: " + permissionKey)
```

## superAdminOnly

```
function superAdminOnly(request, reply):
  if request.user.user_role != "super_admin":
    throw ForbiddenError("Super admin access required")
```

## TypeScript sketch

```typescript
const requirePermission = (permissionKey: string) =>
  async (request: FastifyRequest): Promise<void> => {
    const { rows } = await fastify.db.query(
      `SELECT 1 FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.user_role_id
       JOIN permissions p ON p.permission_id = rp.permission_id
       WHERE ur.user_role_name = $1 AND p.permission_key = $2 LIMIT 1`,
      [request.user.user_role, permissionKey],
    );
    if (rows.length === 0) throw new ForbiddenError(`...`);
  };
```
