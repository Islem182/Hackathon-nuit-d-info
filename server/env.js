/**
 * Loads server-side settings from `.env.local` then `.env` (project root), if present.
 * Variables already set in the environment always win, and `.env.local` wins over `.env`.
 * Used for secrets the browser must never see, e.g. GROQ_API_KEY for the human check.
 */
import { existsSync } from 'node:fs';

for (const file of ['.env.local', '.env']) {
  if (!existsSync(file)) continue;
  if (typeof process.loadEnvFile !== 'function') {
    console.warn(`Skipping ${file}: this Node.js version cannot read .env files (needs 20.12+). Set the variables in the environment instead.`);
    break;
  }
  try { process.loadEnvFile(file); }
  catch (err) { console.warn(`Could not read ${file}: ${err.message}`); }
}
