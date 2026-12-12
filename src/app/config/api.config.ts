import { isDevMode } from '@angular/core';

/**
 * Backend connection.
 * - `npm run build`     → uses the Railway backend below (contact form + AI chat).
 * - `npm run build:ui`  → swaps this file for api.config.ui.ts: no server needed at all.
 * Even with the backend enabled, the UI falls back to offline behaviour if the server can't be reached.
 */
export const BACKEND_ENABLED = true;

export const API_BASE_URL = isDevMode()
  ? 'http://localhost:3000'
  : 'https://huoy-portfolio-backend-production.up.railway.app';
