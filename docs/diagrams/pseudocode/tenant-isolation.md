# Tenant Isolation — Pseudocode

## assertTenantAccess

```
function assertTenantAccess(caller, resourceCompanyId):
  if caller.user_role == "super_admin":
    return  // super_admin bypasses all tenant checks

  if caller.company_id != resourceCompanyId:
    throw ForbiddenError("Access denied to this resource")
```

## fetchScopedResource (service layer pattern)

```
async function getOne(id, caller):
  resource = await repo.findById(id)

  if resource is null:
    throw NotFoundError("Resource not found")

  assertTenantAccess(caller, resource.company_id)

  return resource
```

## list with scoping

```
async function list(caller):
  if caller.user_role == "super_admin":
    return repo.findAll()
  else:
    return repo.findAllByCompany(caller.company_id)
```

## Key design decision

Tenant isolation is enforced in the **service layer**, not in middleware.

Middleware cannot enforce it because:
- It runs before the resource is fetched
- It doesn't know which `company_id` the resource belongs to

The service always fetches first, then checks ownership.
