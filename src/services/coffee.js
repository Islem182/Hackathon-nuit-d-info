/**
 * Litha Coffee Surf loader (our "Litha Coffee Loading" challenge), shared by the whole app.
 * One instance: it only appears for real waits longer than 220 ms, never shows a fake
 * percentage, and counts parallel loads. Theme 'waves' matches the official palette
 * ('coffee' is the espresso-sea variant).
 */
import CoffeeLoader from '../vendor/litha-coffee-surf/coffee-loader.esm.js';

export const coffee = new CoffeeLoader({
  theme: 'waves',
  defaultMessage: 'Brewing the swell…',
  successMessage: 'Your coffee is ready ☕',
  errorMessage: 'Oops! The coffee spilled.',
  progressLabel: 'Loading progress',
});

/**
 * Show the loader while `task` runs.
 * - Cancelled requests (the user switched spot) are never shown as errors.
 * - `quiet: true` is for background lookups whose errors the page already shows
 *   in place: the loader just closes instead of showing the storm.
 */
export async function brew(task, { quiet = false, ...options } = {}) {
  const FAILED = Symbol('failed');
  let failure;
  const guarded = Promise.resolve(typeof task === 'function' ? task(coffee) : task).catch((err) => {
    if (err?.name === 'AbortError' || quiet) {
      failure = err;
      return FAILED;
    }
    throw err;
  });
  const result = await coffee.track(guarded, options);
  if (result === FAILED) throw failure;
  return result;
}
