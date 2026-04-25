import type { Pool } from 'pg';
import { ChargingSessionsRepository } from './charging-sessions.repository.js';
import type { ChargingSession, CreateChargingSessionBody, UpdateChargingSessionBody } from './charging-sessions.types.js';
import type { JwtPayload } from '../../types/jwt.types.js';
import { NotFoundError, ConflictError, ForbiddenError, BadRequestError } from '../../errors/http-errors.js';
import { createLogger } from '../../logger/index.js';

const log = createLogger('charging-sessions.service');

export class ChargingSessionsService {
    private readonly repo: ChargingSessionsRepository;

    constructor(pool: Pool) {
        this.repo = new ChargingSessionsRepository(pool);
    }

    async getAll(caller: JwtPayload): Promise<ChargingSession[]> {
        if (caller.user_role === 'super_admin') return this.repo.findAll();
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'driver') {
            const driverId = await this.getDriverIdOrThrow(caller.sub);
            return this.repo.findByDriverId(driverId);
        }
        return this.repo.findByCompanyId(caller.company_id);
    }

    async getById(id: number, caller: JwtPayload): Promise<ChargingSession> {
        const session = await this.repo.findById(id);
        if (!session) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(session, caller);
        return session;
    }

    async create(body: CreateChargingSessionBody, caller: JwtPayload): Promise<ChargingSession> {
        let companyId: number;
        if (caller.user_role === 'super_admin') {
            if (body.charging_session_company_id == null) throw new BadRequestError('charging_session_company_id is required for super_admin');
            companyId = body.charging_session_company_id;
        } else {
            if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
            companyId = caller.company_id;
        }

        try {
            return await this.repo.create(companyId, body);
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new NotFoundError('Referenced charger, connector, site, or company not found');
            log.error({ err }, 'Failed to create charging session');
            throw err;
        }
    }

    async update(id: number, body: UpdateChargingSessionBody, caller: JwtPayload): Promise<ChargingSession> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(existing, caller);

        if (caller.user_role !== 'super_admin') {
            delete body.charging_session_tariff_id;
            delete body.charging_session_cost;
            delete body.charging_session_discount_id;
            delete body.charging_session_payment_amount;
            delete body.charging_session_payment_status;
        }

        if (Object.keys(body).length === 0) return existing;

        try {
            const updated = await this.repo.update(id, body);
            if (!updated) throw new NotFoundError(`Charging session ${id} not found`);
            return updated;
        } catch (err: unknown) {
            if (isForeignKeyViolation(err)) throw new ConflictError('Referenced resource not found');
            log.error({ err }, 'Failed to update charging session');
            throw err;
        }
    }

    async delete(id: number, caller: JwtPayload): Promise<void> {
        const existing = await this.repo.findById(id);
        if (!existing) throw new NotFoundError(`Charging session ${id} not found`);
        await this.enforceScope(existing, caller);

        const deleted = await this.repo.delete(id);
        if (!deleted) throw new NotFoundError(`Charging session ${id} not found`);
    }

    private async enforceScope(target: ChargingSession, caller: JwtPayload): Promise<void> {
        if (caller.user_role === 'super_admin') return;
        if (caller.company_id === undefined) throw new ForbiddenError('No company assigned');
        if (caller.user_role === 'driver') {
            const driverId = await this.getDriverIdOrThrow(caller.sub);
            if (target.charging_session_driver_id !== driverId) throw new ForbiddenError('Access denied to this session');
            return;
        }
        if (target.charging_session_company_id !== caller.company_id) throw new ForbiddenError('Access denied to this session');
    }

    private async getDriverIdOrThrow(userId: string): Promise<number> {
        const driverId = await this.repo.findDriverIdByUserId(userId);
        if (driverId === null) throw new NotFoundError('Driver profile not found');
        return driverId;
    }
}

function isForeignKeyViolation(err: unknown): boolean {
    return typeof err === 'object' && err !== null && (err as { code?: string }).code === '23503';
}