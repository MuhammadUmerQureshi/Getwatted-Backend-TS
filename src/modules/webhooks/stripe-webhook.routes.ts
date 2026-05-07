/**
 * Route registration for the Stripe webhook receiver.
 *
 * @remarks
 * Wired into the root application at the `/webhooks` prefix from
 * outside the authenticated route scope in
 * {@link ../../main.js | main.ts}. The endpoint authenticates by
 * verifying Stripe's HMAC signature against the raw request body; it
 * does not require a bearer token.
 *
 * **Structure differs from the CRUD modules** because the route
 * validates Stripe signatures rather than client request bodies, and
 * the response shapes are Stripe-defined (`{ received: true }` and
 * `{ error: ... }`) rather than the project's `{ message, request_id,
 * data }` envelope. As a result this module has no schema file, no
 * tenant scoping (the caller is Stripe, not a project user), and no
 * permissions check.
 *
 * **Idempotency**: every event is recorded once in
 * `stripe_webhook_events` keyed by `stripe_event_id`. A duplicate
 * delivery hits the unique constraint and is acknowledged with
 * `{ received: true }` without re-running the handler. The unique
 * violation here is **expected control flow**, not an error — that's
 * why we test the SQLSTATE inline rather than calling
 * {@link mapDbError}, which would translate it into a 409 response.
 *
 * @packageDocumentation
 */

import type { FastifyInstance } from 'fastify';
import type { PoolClient } from 'pg';
import type Stripe from 'stripe';
import { stripe } from '../../lib/stripe.js';
import { config } from '../../config/index.js';
import { pool } from '../../database/pool.js';
import { PaymentsRepository } from '../payments/payments.repository.js';
import { PaymentMethodsRepository } from '../payment-methods/payment-methods.repository.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import { isPgError } from '../../errors/db-error-mapper.js';
import { createLogger } from '../../logger/index.js';

/**
 * Module-scoped logger.
 */
const log = createLogger('stripe-webhook');

/**
 * Postgres SQLSTATE for unique-constraint violation. Used to detect a
 * duplicate webhook delivery (the second insert into
 * `stripe_webhook_events` collides with the first event's primary
 * key).
 */
const PG_UNIQUE_VIOLATION = '23505';

/**
 * Register the Stripe webhook route on a Fastify instance.
 *
 * @remarks
 * Installs a Buffer content-type parser for `application/json` so the
 * raw request body is preserved for HMAC signature verification — the
 * default JSON parser would have already produced an object,
 * destroying the bytes Stripe signed.
 *
 * Each delivery is processed inside a single Postgres transaction:
 *
 * 1. Insert the event into `stripe_webhook_events`. If it collides on
 *    the primary key, ack and return — the event was already processed.
 * 2. Dispatch to the handler for the event type (see {@link dispatch}).
 * 3. Mark the row as processed and increment the attempts counter.
 * 4. On any thrown error, roll back, then write the error string and
 *    bump attempts in a separate (best-effort) update so Stripe
 *    retries can see the attempt count.
 */
export async function stripeWebhookRoutes(fastify: FastifyInstance) {
    fastify.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_req, body, done) => {
        done(null, body);
    });

    fastify.post('/stripe', async (request, reply) => {
        const sig = request.headers['stripe-signature'];
        if (!sig) {
            return reply.status(400).send({ error: 'Missing stripe-signature header' });
        }

        let event: Stripe.Event;
        try {
            event = stripe.webhooks.constructEvent(
                request.body as Buffer,
                sig as string,
                config.stripe.webhookSecret
            );
        } catch (err: unknown) {
            log.warn({ err }, 'Stripe webhook signature verification failed');
            return reply.status(400).send({ error: 'Webhook signature verification failed' });
        }

        const client = await pool.connect();
        try {
            await client.query('BEGIN');

            try {
                await client.query(
                    `INSERT INTO stripe_webhook_events
                        (stripe_event_id, stripe_event_type, stripe_event_api_version, stripe_event_livemode, stripe_event_payload)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [event.id, event.type, event.api_version ?? null, event.livemode, JSON.stringify(event)]
                );
            } catch (insertErr: unknown) {
                if (isPgError(insertErr) && insertErr.code === PG_UNIQUE_VIOLATION) {
                    await client.query('ROLLBACK');
                    log.info({ eventId: event.id }, 'Duplicate webhook event — skipping');
                    return reply.send({ received: true });
                }
                throw insertErr;
            }

            await dispatch(event, client);

            await client.query(
                `UPDATE stripe_webhook_events
                 SET stripe_event_processed_at = NOW(),
                     stripe_event_attempts = stripe_event_attempts + 1,
                     updated_at = NOW()
                 WHERE stripe_event_id = $1`,
                [event.id]
            );

            await client.query('COMMIT');
        } catch (err: unknown) {
            await client.query('ROLLBACK');
            log.error({ err, eventId: event.id, eventType: event.type }, 'Failed to process Stripe webhook event');

            try {
                await client.query(
                    `UPDATE stripe_webhook_events
                     SET stripe_event_error = $1,
                         stripe_event_attempts = stripe_event_attempts + 1,
                         updated_at = NOW()
                     WHERE stripe_event_id = $2`,
                    [String(err), event.id]
                );
            } catch { /* ignore */ }

            return reply.status(500).send({ error: 'Internal error processing webhook' });
        } finally {
            client.release();
        }

        return reply.send({ received: true });
    });
}

/**
 * Apply a verified Stripe event to the Postgres replica.
 *
 * @param event - The decoded Stripe event from
 *                {@link Stripe.Webhooks.constructEvent}.
 * @param client - The transactional client owning the
 *                 `stripe_webhook_events` insert. Every repository
 *                 used here is bound to this client so the dispatch
 *                 commits atomically with the event record.
 *
 * @remarks
 * Handled event types:
 *
 * - `payment_intent.succeeded` — sets the payment row to `succeeded`,
 *   captures `latest_charge` and the receipt URL, stamps `charged_at`.
 * - `payment_intent.payment_failed` — copies Stripe's `last_payment_error`
 *   into the failure code/message columns and propagates `next_action`.
 * - `payment_intent.canceled` — sets status to `canceled`.
 * - `payment_intent.processing` — sets status to `processing`.
 * - `payment_intent.requires_action` — sets status to `requires_action`
 *   and records the next-action type for the client.
 * - `payment_method.detached` — soft-deletes the local PM row by Stripe id.
 * - `customer.deleted` — soft-deletes the matching billing profile.
 *
 * Any other event type is logged and stored in `stripe_webhook_events`
 * for audit but triggers no state change.
 */
async function dispatch(event: Stripe.Event, client: PoolClient): Promise<void> {
    const paymentsRepo = new PaymentsRepository(client);
    const pmRepo = new PaymentMethodsRepository(client);
    const profileRepo = new BillingProfilesRepository(client);

    switch (event.type) {
        case 'payment_intent.succeeded': {
            const pi = event.data.object as Stripe.PaymentIntent;
            const chargeId = typeof pi.latest_charge === 'string'
                ? pi.latest_charge
                : (pi.latest_charge as Stripe.Charge | null)?.id ?? undefined;
            const receiptUrl = typeof pi.latest_charge === 'object' && pi.latest_charge !== null
                ? (pi.latest_charge as Stripe.Charge).receipt_url ?? undefined
                : undefined;
            await paymentsRepo.updateByIntentId(pi.id, {
                payment_status: 'succeeded',
                payment_stripe_charge_id: chargeId,
                payment_receipt_url: receiptUrl,
                payment_charged_at: new Date().toISOString(),
                payment_failure_code: undefined,
                payment_failure_message: undefined,
            });
            break;
        }

        case 'payment_intent.payment_failed': {
            const pi = event.data.object as Stripe.PaymentIntent;
            const lastError = pi.last_payment_error;
            const nextActionType = pi.next_action?.type;
            await paymentsRepo.updateByIntentId(pi.id, {
                payment_status: (pi.status as 'requires_payment_method' | 'requires_action') ?? 'failed',
                payment_failure_code: lastError?.code ?? undefined,
                payment_failure_message: lastError?.message ?? undefined,
                payment_next_action_type: nextActionType,
            });
            break;
        }

        case 'payment_intent.canceled': {
            const pi = event.data.object as Stripe.PaymentIntent;
            await paymentsRepo.updateByIntentId(pi.id, { payment_status: 'canceled' });
            break;
        }

        case 'payment_intent.processing': {
            const pi = event.data.object as Stripe.PaymentIntent;
            await paymentsRepo.updateByIntentId(pi.id, { payment_status: 'processing' });
            break;
        }

        case 'payment_intent.requires_action': {
            const pi = event.data.object as Stripe.PaymentIntent;
            await paymentsRepo.updateByIntentId(pi.id, {
                payment_status: 'requires_action',
                payment_next_action_type: pi.next_action?.type,
            });
            break;
        }

        case 'payment_method.detached': {
            const pm = event.data.object as Stripe.PaymentMethod;
            await pmRepo.softDeleteByStripeId(pm.id);
            break;
        }

        case 'customer.deleted': {
            const customer = event.data.object as Stripe.Customer;
            const result = await client.query<{ billing_profile_id: number }>(
                `SELECT billing_profile_id FROM billing_profiles WHERE billing_profile_stripe_cus_id = $1`,
                [customer.id]
            );
            if (result.rows[0]) {
                await profileRepo.softDelete(result.rows[0].billing_profile_id);
            }
            break;
        }

        default:
            log.info({ type: event.type }, 'Unhandled Stripe webhook event — stored for audit');
    }
}
