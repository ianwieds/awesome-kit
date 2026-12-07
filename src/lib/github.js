/**
 * GitHub repository lookup through the REST API: stars, archived, last push.
 * `fetch` is injected so tests stand in for the network.
 */
const { setTimeout: delay } = require('node:timers/promises');
const { normalizeUrl } = require('./readme');
const { TIMEOUT_MS } = require('./links');

const API = 'https://api.github.com';
const TRIES = 3;
const RETRY_WAIT_MS = 2000;
const RESERVED = new Set([
  'features', 'marketplace', 'topics', 'orgs', 'sponsors', 'about', 'settings', 'apps', 'collections', 'explore',
  'trending', 'enterprise', 'pricing', 'customer-stories', 'security', 'readme', 'login', 'join', 'site', 'blog',
  'resources', 'solutions', 'newsroom', 'mobile', 'codespaces', 'copilot', 'issues', 'pulls', 'notifications', 'new',
  'organizations', 'events', 'discussions',
]);

/**
 * Read a repository URL: `github.com/<owner>/<name>` with nothing after the name.
 * A reserved first segment is a GitHub page, not an owner.
 * @param {string} url
 * @returns {{ owner: string, name: string } | null}
 */
function parseRepo(url) {
  const match = normalizeUrl(url).match(/^https?:\/\/github\.com\/([^/?#]+)\/([^/?#]+)$/);
  return match && !RESERVED.has(match[1].toLowerCase()) ? { owner: match[1], name: match[2] } : null;
}

/**
 * GET a URL, asking again after a server error or no answer (none within the
 * links timeout), a longer wait each time, up to TRIES in all. The last
 * answer, or the last error, is the caller's.
 * @param {string} url
 * @param {object} headers
 * @param {{ fetch: Function, wait: Function }} options
 * @returns {Promise<Response>}
 */
async function getWithRetry(url, headers, { fetch, wait }) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
      if (res.status < 500 || attempt === TRIES) return res;
      await res.body?.cancel();
    } catch (error) {
      if (attempt === TRIES) throw error;
    }
    await wait(RETRY_WAIT_MS * attempt);
  }
}

/**
 * Look up one repository. Sends `GITHUB_TOKEN` as a bearer token when set.
 * @param {{ owner: string, name: string }} repo
 * @param {{ fetch?: Function, userAgent: string, wait?: Function }} options - userAgent is the list's `owner/name`; wait(ms) pauses between tries
 * @returns {Promise<{ stars: number, archived: boolean, pushedAt: Date } | null>} null when missing
 */
async function lookupRepo({ owner, name }, { fetch = globalThis.fetch, userAgent, wait = delay } = {}) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': userAgent };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await getWithRetry(`${API}/repos/${owner}/${name}`, headers, { fetch, wait });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`GitHub API answered ${res.status} for ${owner}/${name}`);

  const body = await res.json();
  return { stars: body.stargazers_count, archived: body.archived, pushedAt: new Date(body.pushed_at) };
}

module.exports = { parseRepo, lookupRepo };
