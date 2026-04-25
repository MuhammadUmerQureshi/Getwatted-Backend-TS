/**
 * Type definitions for the users module.
 *
 * @remarks
 * A **user** is an authenticatable identity in the Getwatted CSMS. The
 * canonical record is split across two systems:
 *
 * - **Keycloak** owns credentials, password reset, and the JWT.
 * - **Postgres** owns the application-domain row (role assignment, company
 *   scoping, profile fields) used by every business-logic query.
 *
 * The two are kept in sync by {@link UsersService}: `user_id` is a UUID
 * shared with Keycloak's user id so the two records always refer to the
 * same person.
 *
 * Field shapes here must stay in lock-step with the JSON Schemas in
 * {@link ../users.schema.js | users.schema.ts}; drift between the two
 * causes silent 500s when the service returns data that fails response
 * validation.
 *
 * @packageDocumentation
 */

/**
 * Full user row as returned by the repository.
 *
 * @remarks
 * The repository performs a join against `user_roles` and `companies`, so
 * the shape includes the resolved `user_role_name` and `company_name`
 * alongside the raw foreign keys. `user_company_id` and `company_name` are
 * nullable because `super_admin` users are not scoped to any tenant.
 */
export interface User {
    /** UUID primary key, identical to the user's Keycloak id. */
    user_id: string;

    /** Foreign key into `user_roles` — see {@link User.user_role_name}. */
    user_role_id: number;

    /** Optional given name, mirrored from Keycloak. */
    user_first_name: string | null;

    /** Optional family name, mirrored from Keycloak. */
    user_last_name: string | null;

    /** Optional email, mirrored from Keycloak. Unique across the table. */
    user_email: string | null;

    /** Optional phone number, application-only (not stored in Keycloak). */
    user_phone: string | null;

    /** Owning tenant; `null` for `super_admin`. */
    user_company_id: number | null;

    /** Human-readable role name resolved from `user_roles`. */
    user_role_name: string;

    /** Human-readable company name resolved from `companies`; `null` if unscoped. */
    company_name: string | null;

    /** ISO-8601 timestamp of row creation. */
    created_at: string;

    /** ISO-8601 timestamp of the most recent update. */
    updated_at: string;
}

/**
 * Request payload accepted by `POST /users`.
 *
 * @remarks
 * `password` is forwarded to Keycloak only; it is never stored in
 * Postgres. `user_company_id` is required even though the underlying
 * column is nullable — the only legitimate `null` is for `super_admin`
 * users, and {@link UsersService.create} forbids that role from this
 * endpoint.
 */
export interface CreateUserBody {
    /** Foreign key into `user_roles`. Cannot reference the `super_admin` role. */
    user_role_id: number;

    /** Email address; must be a valid format and unique across users. */
    user_email: string;

    /** Initial password; must be at least 8 characters. */
    password: string;

    /** Owning tenant. Required for every role except `super_admin` (rejected). */
    user_company_id: number;

    /** Optional given name. */
    user_first_name?: string;

    /** Optional family name. */
    user_last_name?: string;

    /** Optional phone number. */
    user_phone?: string;
}

/**
 * Request payload accepted by `PUT /users/:id`.
 *
 * @remarks
 * Every field is optional — a partial update only writes the fields that
 * are present. Submitting an empty `request_body` is a no-op and returns
 * the existing row unchanged.
 *
 * **Restricted fields:** non-`super_admin` callers cannot change
 * `user_role_id` or `user_company_id`; the service silently strips them
 * from the body before applying the update. This prevents tenants from
 * laterally moving users between companies or escalating their own role.
 */
export interface UpdateUserBody {
    /** Reassign the user to a different role (super_admin only). */
    user_role_id?: number;

    /** Update the given name. */
    user_first_name?: string;

    /** Update the family name. */
    user_last_name?: string;

    /** Update the email. Must remain unique across users. */
    user_email?: string;

    /** Update the phone number. */
    user_phone?: string;

    /** Move the user to a different company (super_admin only). */
    user_company_id?: number;
}