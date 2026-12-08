/**
 * The one network request the checks make: a GET that asks again after a
 * server error or no answer. `fetch` and `wait` are injected so tests stand in
 * for the network and the clock.
 */
const { setTimeout: delay } = require('node:timers/promises');

const TIMEOUT_MS = 10000;
const TRIES = 3;
const RETRY_WAIT_MS = 2000;

/**
 * GET a URL, each try bounded by TIMEOUT_MS, asking again after a 5xx answer or
 * a thrown error the caller does not count as an answer, a longer wait each
 * time, up to TRIES in all. The last answer, or the last error, is the caller's.
 * @param {string} url
 * @param {object} init - fetch options; each try gets its own timeout signal
 * @param {{ fetch?: Function, wait?: Function, isAnswer?: Function }} [options] - wait(ms) pauses between tries; isAnswer(error) true ends the tries
 * @returns {Promise<Response>}
 */
async function fetchWithRetry(url, init, { fetch = globalThis.fetch, wait = delay, isAnswer = () => false } = {}) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status < 500 || attempt === TRIES) return res;
      await res.body?.cancel();
    } catch (error) {
      if (attempt === TRIES || isAnswer(error)) throw error;
    }
    await wait(RETRY_WAIT_MS * attempt);
  }
}

module.exports = { fetchWithRetry, TIMEOUT_MS, TRIES };
