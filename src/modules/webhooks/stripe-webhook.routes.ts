import type { FastifyInstance } from 'fastify';
import type { PoolClient } from 'pg';
import type Stripe from 'stripe';
import { stripe } from '../../lib/stripe.js';
import { config } from '../../config/index.js';
import { pool } from '../../database/pool.js';
import { PaymentsRepository } from '../payments/payments.repository.js';
import { PaymentMethodsRepository } from '../payment-methods/payment-methods.repository.js';
import { BillingProfilesRepository } from '../billing-profiles/billing-profiles.repository.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('stripe-webhook');

export async function stripeWebhookRoutes(fastify: FastifyInstance) {
    // Stripe signature verification requires the raw, unparsed request body.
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

        // ── Idempotency: acquire a client and try to INSERT the event record ──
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
                // 23505 = unique_violation → event already processed
                if (isPgError(insertErr) && insertErr.code === '23505') {
                    await client.query('ROLLBACK');
                    log.info({ eventId: event.id }, 'Duplicate webhook event — skipping');
                    return reply.send({ received: true });
                }
                throw insertErr;
            }

            // ── Dispatch ──────────────────────────────────────────────────────
            await dispatch(event, client);

            // Mark as processed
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

            // Record the error in a separate transaction so Stripe retries can see the attempt count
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
            // Find the billing profile by Stripe customer id and soft-delete it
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
            // All unhandled events (including charge.dispute.*, charge.refunded, etc.)
            // are stored in stripe_webhook_events for audit but trigger no state changes.
            log.info({ type: event.type }, 'Unhandled Stripe webhook event — stored for audit');
    }
}

function isPgError(err: unknown): err is { code: string } {
    return typeof err === 'object' && err !== null && 'code' in err;
}
