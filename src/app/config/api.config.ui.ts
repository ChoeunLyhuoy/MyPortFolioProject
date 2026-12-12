/**
 * UI-only build (npm run build:ui). Replaces api.config.ts via angular.json fileReplacements.
 * No HTTP calls are made: the chatbot answers from built-in content and the contact
 * form opens the visitor's email app with the message pre-filled.
 */
export const BACKEND_ENABLED = false;
export const API_BASE_URL = '';
