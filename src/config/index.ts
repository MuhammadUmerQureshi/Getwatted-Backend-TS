import { readFileSync } from 'fs';
import { join } from 'path';
import type { AppConfig } from './types.js';

const raw = readFileSync(join(process.cwd(), 'config.json'), 'utf-8');

export const config: AppConfig = JSON.parse(raw);