// Vercel serverless function: serves /api/raw with the same allow-listed proxy.
export { handleRaw as default } from '../server/proxy.js';
