/**
 * TypeScript type definitions for the tariffs module.
 *
 * @remarks
 * These interfaces mirror the JSON Schemas in
 * {@link ../tariffs.schema.js | tariffs.schema.ts} and the columns of
 * the `tariffs` table. Hand-maintained — the two must stay in lock-step
 * or response validation will start emitting silent 500s.
 *
 * Numeric rate/fee columns are typed as `string` because Postgres
 * `NUMERIC` is returned as text by `node-postgres` (preserving precision).
 *
 * @packageDocumentation
 */

/**
 * Pricing model selector for a tariff.
 */
export type TariffType = 'time_based' | 'energy_based' | 'flat' | 'hybrid';

/**
 * Unit the tariff rates are denominated in.
 */
export type TariffPer = 'kwh' | 'minute' | 'hour' | 'session';

/**
 * Full row shape returned by the repository, including the joined
 * `company_name` display field.
 */
export interface Tariff {
    tariffs_id: number;
    tariffs_company_id: number;
    tariffs_enabled: boolean;
    tariffs_name: string;
    tariffs_type: TariffType | null;
    tariffs_per: TariffPer | null;
    tariffs_rate_daytime: string | null;
    tariffs_rate_nighttime: string | null;
    tariffs_daytime_from: string | null;
    tariffs_daytime_to: string | null;
    tariffs_nighttime_from: string | null;
    tariffs_nighttime_to: string | null;
    tariffs_fixed_start_fee: string | null;
    tariffs_idle_charging_fee: string | null;
    tariffs_idle_apply_after_sec: number | null;
    created_at: string;
    updated_at: string;
    company_name: string;
}

/**
 * Request payload for `POST /tariffs`.
 *
 * @remarks
 * `tariffs_company_id` is optional at the type level; the service
 * requires it from `super_admin` callers and ignores it for everyone
 * else (substituting the caller's `company_id` claim).
 */
export interface CreateTariff {
    tariffs_name: string;
    tariffs_company_id?: number;
    tariffs_enabled?: boolean;
    tariffs_type?: TariffType;
    tariffs_per?: TariffPer;
    tariffs_rate_daytime?: number;
    tariffs_rate_nighttime?: number;
    tariffs_daytime_from?: string;
    tariffs_daytime_to?: string;
    tariffs_nighttime_from?: string;
    tariffs_nighttime_to?: string;
    tariffs_fixed_start_fee?: number;
    tariffs_idle_charging_fee?: number;
    tariffs_idle_apply_after_sec?: number;
}

/**
 * Request payload for `PUT /tariffs/:id`. Every field is optional;
 * the repository only updates columns whose value is not `undefined`.
 */
export interface UpdateTariff {
    tariffs_name?: string;
    tariffs_company_id?: number;
    tariffs_enabled?: boolean;
    tariffs_type?: TariffType;
    tariffs_per?: TariffPer;
    tariffs_rate_daytime?: number;
    tariffs_rate_nighttime?: number;
    tariffs_daytime_from?: string;
    tariffs_daytime_to?: string;
    tariffs_nighttime_from?: string;
    tariffs_nighttime_to?: string;
    tariffs_fixed_start_fee?: number;
    tariffs_idle_charging_fee?: number;
    tariffs_idle_apply_after_sec?: number;
}