/**
 * Retry-with-backoff helper for flaky async operations.
 *
 * Backoff math
 * ------------
 * For a given retry, the *base* delay grows exponentially with the number of
 * attempts already made:
 *
 *     base(attempt) = initialDelayMs * backoffFactor ^ (attempt - 1)
 *
 * where `attempt` is 1-indexed and counts the attempt that just failed. So the
 * delay *before* the 2nd attempt uses exponent 0 (== initialDelayMs), before
 * the 3rd attempt exponent 1 (== initialDelayMs * backoffFactor), and so on.
 *
 * The base is then clamped to a ceiling so it never runs away:
 *
 *     capped(attempt) = min(base(attempt), maxDelayMs)
 *
 * With `jitter` enabled we apply *full jitter* (per AWS's "Exponential Backoff
 * And Jitter"): the actual delay is sampled uniformly from the whole window:
 *
 *     delay = random() * capped(attempt)        // random() in [0, 1)
 *
 * giving a value in [0, capped]. Full jitter spreads retries out and avoids the
 * thundering-herd problem where many clients retry in lockstep.
 *
 * Edge cases:
 *  - maxAttempts === 1: `fn` runs exactly once; no delay is ever computed.
 *  - initialDelayMs === 0 (or maxDelayMs === 0): every delay collapses to 0,
 *    so retries happen back-to-back with no wait.
 *  - backoffFactor <= 1: delays stay flat (== initialDelayMs) or shrink rather
 *    than grow; still valid, just not exponential.
 */

export interface RetryOptions {
  /** Maximum number of times `fn` is invoked in total (>= 1). */
  maxAttempts: number;
  /** Base delay used for the first retry, in milliseconds. */
  initialDelayMs: number;
  /** Upper bound applied to every computed delay, in milliseconds. */
  maxDelayMs: number;
  /** Multiplier applied per retry to grow the delay exponentially. */
  backoffFactor: number;
  /** When true, apply full jitter to each delay. */
  jitter: boolean;
  /**
   * Predicate deciding whether a given error is retryable. Defaults to always
   * retrying. Returning false short-circuits and rethrows immediately.
   */
  shouldRetry?: (error: unknown) => boolean;
  /**
   * Injectable delay primitive. Defaults to a real `setTimeout`-based sleep.
   * Override in tests to avoid real timers.
   */
  sleep?: (ms: number) => Promise<void>;
  /**
   * Injectable randomness source returning a value in [0, 1). Defaults to
   * `Math.random`. Override in tests to make jitter deterministic.
   */
  random?: () => number;
}

/** Real-timer sleep used when no `sleep` override is provided. */
function defaultSleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Compute the delay (in ms) to wait *before* the next attempt, given the
 * 1-indexed number of the attempt that just failed. Exposed for testing the
 * backoff sequence and jitter bounds in isolation.
 */
export function computeBackoffDelay(
  attempt: number,
  options: Pick<
    RetryOptions,
    'initialDelayMs' | 'maxDelayMs' | 'backoffFactor' | 'jitter'
  > & { random?: () => number },
): number {
  const { initialDelayMs, maxDelayMs, backoffFactor, jitter } = options;
  const random = options.random ?? Math.random;

  // Exponent is (attempt - 1) so the first retry uses initialDelayMs as-is.
  const exponent = Math.max(0, attempt - 1);
  const base = initialDelayMs * Math.pow(backoffFactor, exponent);
  const capped = Math.min(base, maxDelayMs);

  if (!jitter) {
    return capped;
  }
  // Full jitter: uniform sample across the whole [0, capped] window.
  return random() * capped;
}

/**
 * Invoke `fn`, retrying on failure with exponential backoff (and optional full
 * jitter) until it succeeds or attempts are exhausted.
 *
 * @throws the last error thrown by `fn` once attempts are exhausted, or
 *         immediately if `shouldRetry` rejects an error.
 */
export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const {
    maxAttempts,
    shouldRetry = () => true,
    sleep = defaultSleep,
    random = Math.random,
  } = options;

  if (!Number.isFinite(maxAttempts) || maxAttempts < 1) {
    throw new RangeError(`maxAttempts must be a finite number >= 1, got ${maxAttempts}`);
  }

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      const isFinalAttempt = attempt >= maxAttempts;
      if (isFinalAttempt || !shouldRetry(error)) {
        throw error;
      }

      const delay = computeBackoffDelay(attempt, { ...options, random });
      await sleep(delay);
    }
  }

  // Unreachable: the loop either returns or throws. Present to satisfy the
  // type checker and as a defensive backstop.
  throw lastError;
}
