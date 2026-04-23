import pino from 'pino';
import { config } from '../config/index.js';

export const logger = pino({
    level: config.logging.level,
    transport: {
        target: 'pino-pretty',
        options: { colorize: true }
    }
});

export function createLogger(module: string, level?: string) {
    return logger.child({ module }, { level: level ?? config.logging.level });
}