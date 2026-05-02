/**
 * Shared JSON Schema envelope builders used across all modules.
 *
 * @remarks
 * Every module's route schema wraps its response data in a standard envelope
 * and its request body in a standard request envelope. These factory functions
 * define those wrappers once so they can be imported by every module rather
 * than copy-pasted into each schema file.
 *
 * @packageDocumentation
 */

/**
 * Build the standard API response envelope schema.
 *
 * @param schema - JSON Schema describing the `data` field.
 * @returns Schema for `{ message: string, request_id: string, data: <schema> }`.
 */
export const responseEnvelope = (schema: object) => ({
    type: 'object',
    properties: {
        message: { type: 'string' },
        request_id: { type: 'string' },
        data: schema,
    },
});

/**
 * Build the standard API request envelope schema.
 *
 * @param schema - JSON Schema describing the `request_body` field.
 * @returns Schema for `{ message?: string, request_info?: object, request_body: <schema> }`.
 */
export const requestEnvelope = (schema: object) => ({
    type: 'object',
    required: ['request_body'],
    properties: {
        request_id: { type: 'string' },
        message: { type: 'string' },
        request_info: { type: 'object' },
        request_body: schema,
    },
});