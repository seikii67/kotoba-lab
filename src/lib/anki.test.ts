import { afterEach, describe, expect, it, vi } from 'vitest';
import { realDeckSource } from './anki';

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('AnkiConnect answerCards payload', () => {
  it('sends cardId and ease in the shape AnkiConnect expects', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(JSON.stringify({ result: [true, true], error: null }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const results = await realDeckSource.answerCards([
      { card: 1700000000001, ease: 3 },
      { card: 1700000000002, ease: 1 },
    ]);

    expect(results).toEqual([true, true]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('/anki');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      action: 'answerCards',
      version: 6,
      params: {
        answers: [
          { cardId: 1700000000001, ease: 3 },
          { cardId: 1700000000002, ease: 1 },
        ],
      },
    });
  });

  it('returns an empty list without calling Anki when there is nothing to send', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);

    await expect(realDeckSource.answerCards([])).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
