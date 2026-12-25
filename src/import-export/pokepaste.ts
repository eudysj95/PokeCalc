// PokeCalc — pokepast.es link resolution
// Accepts only https://pokepast.es/<id> (optional www., /raw, trailing slash)
// and fetches the canonical /raw URL with a hard timeout. Other hosts are
// rejected before any network call.

import { UI } from '../i18n/es';

const DEFAULT_TIMEOUT_MS = 10_000;

export type FetchLike = (
  url: string,
  init?: { signal?: AbortSignal },
) => Promise<{ ok: boolean; status: number; text: () => Promise<string> }>;

export type ParsedPokepasteInput =
  | { kind: 'text'; text: string }
  | { kind: 'link'; id: string; rawUrl: string }
  | { kind: 'error'; error: string };

export type FetchResult =
  | { ok: true; text: string }
  | { ok: false; error: string };

const LINK_ALLOWED_HOST = /^https:\/\/(?:www\.)?pokepast\.es(?:\/|$)/i;
const LINK_PATTERN = /^https:\/\/(?:www\.)?pokepast\.es\/([A-Za-z0-9]+)(?:\/raw)?\/?$/i;
// A bare "pokepast.es/<id>" (as copied from mobile share sheets) is accepted
// and treated as https. Other scheme-less links stay rejected.
const BARE_LINK_PATTERN = /^pokepast\.es\/([A-Za-z0-9]+)(?:\/raw)?\/?$/i;
const URL_LIKE = /^(?:[a-z][a-z0-9+.-]*:\/\/|www\.|\/\/)/i;
const BARE_HOST_LIKE = /^pokepast\.es(?:\/|$)/i;
const POKEPAST_HOST_PREFIX = /^(?:\/\/)?pokepast\.es(?:\/|$)/i;

/**
 * Classify input as paste text, an allowed pokepast.es link, or an error.
 * Link-like input that is not an allowed https pokepast.es link is rejected
 * here, before any network call.
 */
export function parsePokepasteInput(input: string): ParsedPokepasteInput {
  const trimmed = input.trim();
  const urlLike = URL_LIKE.test(trimmed);
  const bareHostLike = BARE_HOST_LIKE.test(trimmed);
  if (!urlLike && !bareHostLike) {
    return { kind: 'text', text: input };
  }

  const allowed = trimmed.match(LINK_PATTERN) ?? trimmed.match(BARE_LINK_PATTERN);
  if (allowed) {
    const id = allowed[1];
    return {
      kind: 'link',
      id,
      rawUrl: `https://pokepast.es/${id}/raw`,
    };
  }

  if (LINK_ALLOWED_HOST.test(trimmed) || POKEPAST_HOST_PREFIX.test(trimmed)) {
    return { kind: 'error', error: UI.teams.importLinkInvalid };
  }
  return { kind: 'error', error: UI.teams.importLinkUnsupported };
}

const defaultFetch: FetchLike = (url, init) => fetch(url, init);

/** Fetch the raw paste text from a canonical pokepast.es raw URL. */
export async function fetchPokepasteRaw(
  rawUrl: string,
  fetchImpl: FetchLike = defaultFetch,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<FetchResult> {
  const controller = new AbortController();
  let timedOut = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
      reject(new Error('timeout'));
    }, timeoutMs);
  });

  try {
    const response = await Promise.race([
      fetchImpl(rawUrl, { signal: controller.signal }),
      timeout,
    ]);

    if (!response.ok) {
      return {
        ok: false,
        error: UI.teams.importFetchFailed.replace('{status}', String(response.status)),
      };
    }

    const text = await Promise.race([response.text(), timeout]);
    return { ok: true, text };
  } catch {
    return {
      ok: false,
      error: timedOut ? UI.teams.importFetchTimeout : UI.teams.importFetchNetwork,
    };
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}

export interface ResolvePokepasteOptions {
  fetch?: FetchLike;
  timeoutMs?: number;
}

/** Resolve user input (paste text or pokepast.es link) to paste text. */
export async function resolvePokepasteInput(
  input: string,
  options: ResolvePokepasteOptions = {},
): Promise<FetchResult> {
  const parsed = parsePokepasteInput(input);
  if (parsed.kind === 'error') {
    return { ok: false, error: parsed.error };
  }
  if (parsed.kind === 'text') {
    return { ok: true, text: parsed.text };
  }
  return fetchPokepasteRaw(parsed.rawUrl, options.fetch, options.timeoutMs);
}
