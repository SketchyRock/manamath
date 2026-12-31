// Everything that depends only on the time, so the server and every client agree without messages.
import { rng } from './rng.js';

export const DAY_MS = 20 * 60_000;
export const STARFALL_EVERY = 15 * 60_000;
export const STARFALL_MS = 90_000;
const WEATHER_MS = 10 * 60_000;

// 0 is sunrise, 0.3 noon, 0.6 sunset, 0.6 to 1 night.
export const dayPhase = (now) => (now % DAY_MS) / DAY_MS;
export const isNight = (now) => dayPhase(now) >= 0.6;
export const isRaining = (now) => rng('rain' + Math.floor(now / WEATHER_MS))() < 0.25;

export const starfallIndex = (now) => Math.floor(now / STARFALL_EVERY);
export const starfallActive = (now) => now % STARFALL_EVERY < STARFALL_MS;
export const nextStarfall = (now) => (starfallIndex(now) + 1) * STARFALL_EVERY;

// Daily things change at midnight UTC so everyone shares them.
export const today = (now) => new Date(now).toISOString().slice(0, 10);
