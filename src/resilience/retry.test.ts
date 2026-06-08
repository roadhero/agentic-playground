import { describe, it, expect, vi } from 'vitest';
import { withRetry, computeBackoffDelay, type RetryOptions } from './retry';

/** A `sleep` stand-in that records every requested delay and never waits. */
function recordingSleep() {
  const delays: number[] = [];
  const sleep = (ms: number) => {
    delays.push(ms);
    return Promise.resolve();
  };
  return { delays, sleep };
}

/** Base options with deterministic, no-jitter, instant-sleep defaults. */
function baseOptions(overrides: Partial<RetryOptions> = {}): RetryOptions {
  return {
    maxAttempts: 3,
    initialDelayMs: 100,
    maxDelayMs: 10_000,
    backoffFactor: 2,
    jitter: false,
    sleep: () => Promise.resolve(),
    random: () => 0.5,
    ...overrides,
  };
}

describe('withRetry', () => {
  it('succeeds after N failures and returns the resolved value', async () => {
    const fn = vi
      .fn<[], Promise<string>>()
      .mockRejectedValueOnce(new Error('fail 1'))
      .mockRejectedValueOnce(new Error('fail 2'))
      .mockResolvedValueOnce('ok');

    const { delays, sleep } = recordingSleep();
    const result = await withRetry(fn, baseOptions({ maxAttempts: 5, sleep }));

    expect(result).toBe('ok');
    expect(fn).toHaveBeenCalledTimes(3);
    // Two failures => two backoff waits (100, then 200).
    expect(delays).toEqual([100, 200]);
  });

  it('returns immediately on first success without sleeping', async () => {
    const fn = vi.fn().mockResolvedValue(42);
    const { delays, sleep } = recordingSleep();

    const result = await withRetry(fn, baseOptions({ sleep }));

    expect(result).toBe(42);
    expect(fn).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  it('rethrows the last error after exhausting attempts', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('first'))
      .mockRejectedValueOnce(new Error('second'))
      .mockRejectedValue(new Error('last'));

    const { delays, sleep } = recordingSleep();

    await expect(
      withRetry(fn, baseOptions({ maxAttempts: 3, sleep })),
    ).rejects.toThrow('last');

    expect(fn).toHaveBeenCalledTimes(3);
    // Delays only happen *between* attempts, so 3 attempts => 2 sleeps.
    expect(delays).toEqual([100, 200]);
  });

  it('does not retry when shouldRetry returns false', async () => {
    const nonRetryable = new Error('non-retryable');
    const fn = vi.fn().mockRejectedValue(nonRetryable);
    const shouldRetry = vi.fn().mockReturnValue(false);
    const { delays, sleep } = recordingSleep();

    await expect(
      withRetry(fn, baseOptions({ maxAttempts: 5, shouldRetry, sleep })),
    ).rejects.toBe(nonRetryable);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(shouldRetry).toHaveBeenCalledWith(nonRetryable);
    expect(delays).toEqual([]);
  });

  it('retries only errors permitted by shouldRetry', async () => {
    const retryable = new Error('retry-me');
    const fatal = new Error('stop');
    const fn = vi
      .fn()
      .mockRejectedValueOnce(retryable)
      .mockRejectedValueOnce(fatal);
    const shouldRetry = (err: unknown) => err === retryable;
    const { sleep } = recordingSleep();

    await expect(
      withRetry(fn, baseOptions({ maxAttempts: 5, shouldRetry, sleep })),
    ).rejects.toBe(fatal);

    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('runs fn exactly once when maxAttempts === 1 and never sleeps', async () => {
    const err = new Error('boom');
    const fn = vi.fn().mockRejectedValue(err);
    const { delays, sleep } = recordingSleep();

    await expect(
      withRetry(fn, baseOptions({ maxAttempts: 1, sleep })),
    ).rejects.toBe(err);

    expect(fn).toHaveBeenCalledTimes(1);
    expect(delays).toEqual([]);
  });

  it('rejects invalid maxAttempts', async () => {
    const fn = vi.fn().mockResolvedValue('x');
    await expect(withRetry(fn, baseOptions({ maxAttempts: 0 }))).rejects.toThrow(
      RangeError,
    );
    expect(fn).not.toHaveBeenCalled();
  });

  it('uses zero delays when initialDelayMs is 0', async () => {
    const fn = vi
      .fn()
      .mockRejectedValueOnce(new Error('a'))
      .mockResolvedValueOnce('done');
    const { delays, sleep } = recordingSleep();

    const result = await withRetry(
      fn,
      baseOptions({ initialDelayMs: 0, sleep }),
    );

    expect(result).toBe('done');
    expect(delays).toEqual([0]);
  });
});

describe('computeBackoffDelay', () => {
  it('produces an exponential sequence without jitter', () => {
    const opts = {
      initialDelayMs: 100,
      maxDelayMs: 10_000,
      backoffFactor: 2,
      jitter: false,
    };
    const sequence = [1, 2, 3, 4, 5].map((attempt) =>
      computeBackoffDelay(attempt, opts),
    );
    // 100 * 2^(attempt-1): 100, 200, 400, 800, 1600
    expect(sequence).toEqual([100, 200, 400, 800, 1600]);
  });

  it('clamps the delay to maxDelayMs as a ceiling', () => {
    const opts = {
      initialDelayMs: 100,
      maxDelayMs: 500,
      backoffFactor: 2,
      jitter: false,
    };
    const sequence = [1, 2, 3, 4, 5].map((attempt) =>
      computeBackoffDelay(attempt, opts),
    );
    // Raw would be 100, 200, 400, 800, 1600 -> capped at 500.
    expect(sequence).toEqual([100, 200, 400, 500, 500]);
  });

  it('stays flat when backoffFactor is 1', () => {
    const opts = {
      initialDelayMs: 250,
      maxDelayMs: 10_000,
      backoffFactor: 1,
      jitter: false,
    };
    const sequence = [1, 2, 3].map((attempt) =>
      computeBackoffDelay(attempt, opts),
    );
    expect(sequence).toEqual([250, 250, 250]);
  });

  it('keeps full-jitter delays within [0, capped]', () => {
    const opts = {
      initialDelayMs: 100,
      maxDelayMs: 1_000,
      backoffFactor: 2,
      jitter: true,
    };
    // Sweep random across its [0, 1) range for several attempts; every result
    // must fall within the capped window for that attempt.
    for (let attempt = 1; attempt <= 6; attempt++) {
      const capped = Math.min(100 * 2 ** (attempt - 1), 1_000);
      for (const r of [0, 0.1, 0.5, 0.9, 0.999999]) {
        const delay = computeBackoffDelay(attempt, { ...opts, random: () => r });
        expect(delay).toBeGreaterThanOrEqual(0);
        expect(delay).toBeLessThanOrEqual(capped);
        expect(delay).toBeCloseTo(r * capped, 10);
      }
    }
  });

  it('returns 0 for full jitter when random() is 0', () => {
    const delay = computeBackoffDelay(3, {
      initialDelayMs: 100,
      maxDelayMs: 10_000,
      backoffFactor: 2,
      jitter: true,
      random: () => 0,
    });
    expect(delay).toBe(0);
  });
});
