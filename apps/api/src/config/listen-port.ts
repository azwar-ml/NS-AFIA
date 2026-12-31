/**
 * The port the API listens on.
 * On a host (NODE_ENV=production) the platform gives PORT, so PORT wins, then API_PORT, then 8000.
 * On a developer machine the launcher (scripts/start-dev.ps1) gives PORT to the website, so only API_PORT is read there.
 */
export function listenPort(env: NodeJS.ProcessEnv = process.env): number {
  const names = env.NODE_ENV === 'production' ? ['PORT', 'API_PORT'] : ['API_PORT'];
  const name = names.find(candidate => env[candidate]);
  const port = name ? Number(env[name]) : 8000;
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`${name} must be an integer between 1 and 65535`);
  }
  return port;
}
