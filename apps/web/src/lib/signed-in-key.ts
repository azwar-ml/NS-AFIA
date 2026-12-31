/**
 * The browser storage key of the "this browser signed in" hint. It has its own file with no imports,
 * so both server-safe code (lib/api.ts) and the hook file (lib/site-preferences.ts) can read it.
 */
export const SIGNED_IN_KEY = 'nsafia-signed-in';
