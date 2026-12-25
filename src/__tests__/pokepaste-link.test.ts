// PokeCalc — pokepast.es link resolution
// Detection is automatic; only https://pokepast.es/<id> links are allowed and
// fetched through https://pokepast.es/<id>/raw with a hard timeout.

import {
  fetchPokepasteRaw,
  parsePokepasteInput,
  resolvePokepasteInput,
  type FetchLike,
} from '../import-export/pokepaste';

describe('parsePokepasteInput', () => {
  it('treats non-URL input as raw paste text', () => {
    const paste = 'Garchomp @ Choice Band\n- Earthquake';
    expect(parsePokepasteInput(paste)).toEqual({ kind: 'text', text: paste });
  });

  it.each([
    ['https://pokepast.es/abc123', 'abc123'],
    ['https://www.pokepast.es/abc123', 'abc123'],
    ['https://pokepast.es/abc123/raw', 'abc123'],
    ['https://www.pokepast.es/abc123/raw/', 'abc123'],
    ['  https://pokepast.es/AbC123/  ', 'AbC123'],
    ['pokepast.es/abc123', 'abc123'],
    ['pokepast.es/AbC123/raw/', 'AbC123'],
  ])('detects %p and derives the raw URL', (input, id) => {
    expect(parsePokepasteInput(input)).toEqual({
      kind: 'link',
      id,
      rawUrl: `https://pokepast.es/${id}/raw`,
    });
  });

  it.each([
    'http://pokepast.es/abc123',
    'https://example.com/abc123',
    'https://pokepast.es.evil.com/abc123',
    'https://pokepast.es@evil.com/abc123',
    'www.pokepast.es/abc123',
  ])('rejects non-allowlisted link %p with a Spanish error', (input) => {
    const parsed = parsePokepasteInput(input);
    expect(parsed).toEqual({
      kind: 'error',
      error: 'Solo se admiten enlaces https:// de pokepast.es',
    });
  });

  it.each([
    'https://pokepast.es/',
    'https://pokepast.es/abc123/other',
    'https://pokepast.es/abc123?x=1',
    'https://pokepast.es/abc-123',
    'pokepast.es/',
    'pokepast.es/abc-123',
    '//pokepast.es/abc123',
  ])('rejects malformed pokepast.es link %p', (input) => {
    const parsed = parsePokepasteInput(input);
    expect(parsed).toEqual({
      kind: 'error',
      error: 'El enlace de pokepast.es no es válido',
    });
  });
});

describe('fetchPokepasteRaw', () => {
  it('fetches the raw URL and returns its text', async () => {
    const calls: { url: string; signal?: AbortSignal }[] = [];
    const fetchImpl: FetchLike = async (url, init) => {
      calls.push({ url, signal: init?.signal });
      return { ok: true, status: 200, text: async () => 'Garchomp @ Choice Band' };
    };

    const result = await fetchPokepasteRaw(
      'https://pokepast.es/abc123/raw',
      fetchImpl,
    );

    expect(result).toEqual({ ok: true, text: 'Garchomp @ Choice Band' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://pokepast.es/abc123/raw');
    expect(calls[0].signal).toBeInstanceOf(AbortSignal);
  });

  it('reports HTTP errors in Spanish with the status code', async () => {
    const fetchImpl: FetchLike = async () => ({
      ok: false,
      status: 404,
      text: async () => '',
    });

    const result = await fetchPokepasteRaw(
      'https://pokepast.es/missing/raw',
      fetchImpl,
    );

    expect(result).toEqual({
      ok: false,
      error: 'No se pudo descargar el pokepaste (HTTP 404)',
    });
  });

  it('reports network failures in Spanish', async () => {
    const fetchImpl: FetchLike = async () => {
      throw new Error('offline');
    };

    const result = await fetchPokepasteRaw(
      'https://pokepast.es/abc123/raw',
      fetchImpl,
    );

    expect(result).toEqual({
      ok: false,
      error: 'No se pudo conectar con pokepast.es',
    });
  });

  it('aborts the request and reports a timeout after the deadline', async () => {
    let aborted = false;
    const fetchImpl: FetchLike = (_url, init) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener('abort', () => {
          aborted = true;
          reject(new Error('aborted'));
        });
      });

    const result = await fetchPokepasteRaw(
      'https://pokepast.es/slow/raw',
      fetchImpl,
      25,
    );

    expect(aborted).toBe(true);
    expect(result).toEqual({
      ok: false,
      error: 'Se agotó el tiempo de espera al descargar el pokepaste',
    });
  });
});

describe('resolvePokepasteInput', () => {
  it('returns paste text without calling fetch', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => '',
    }));

    const result = await resolvePokepasteInput('Pikachu\n- Thunderbolt', {
      fetch: fetchImpl,
    });

    expect(result).toEqual({ ok: true, text: 'Pikachu\n- Thunderbolt' });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('rejects disallowed hosts before any network call', async () => {
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      status: 200,
      text: async () => '',
    }));

    const result = await resolvePokepasteInput('https://example.com/abc', {
      fetch: fetchImpl,
    });

    expect(result).toEqual({
      ok: false,
      error: 'Solo se admiten enlaces https:// de pokepast.es',
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('fetches an allowed link through the canonical raw URL', async () => {
    const calls: string[] = [];
    const fetchImpl: FetchLike = async (url) => {
      calls.push(url);
      return {
        ok: true,
        status: 200,
        text: async () => 'Pikachu @ Light Ball\n- Thunderbolt',
      };
    };

    const result = await resolvePokepasteInput(
      'https://www.pokepast.es/AbC123/raw/',
      { fetch: fetchImpl },
    );

    expect(result).toEqual({
      ok: true,
      text: 'Pikachu @ Light Ball\n- Thunderbolt',
    });
    expect(calls).toEqual(['https://pokepast.es/AbC123/raw']);
  });
});
