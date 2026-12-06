/**
 * The window reading: decode speed over the last N decode-timed steps.
 *
 * `sessionStats` states its own scope — whole-log, independent of how much
 * history a client paged in — so the shipped pill divides the session's whole
 * decode time into its whole output tokens and the figure can only fall as a
 * conversation grows. A window is derivable on the client from the settled
 * assistant nodes the Chat target holds, and that is what this module folds.
 *
 * **The fold costs the tail, never the transcript**, and two properties carry
 * that. A first fold walks backwards from the end and stops once it holds N
 * steps. A later fold compares the transcript it is handed against the one it
 * last folded and reads only the nodes that arrived since — which it can do
 * because a snapshot publication preserves the identity of an unchanged node
 * list. A transcript that was re-paged (shorter, or with a different node where
 * the previous fold ended) is folded from the tail again, so a stale cache can
 * never survive as a wrong number.
 *
 * **A rate is bounded by what decoding can physically do, and summing needs a
 * per-step floor to keep that bound.** A step that ends in a tool call reports
 * its tokens in one burst, so its decode window collapses toward the clock's
 * resolution while its token count is real — and a sum that adds those tokens to
 * a denominator that barely grew can leave the range of any backend. Folded
 * without a floor, eight such steps read 13,333 tok/s; discussion #15009 reports
 * the same shape on the shipped pill at 12,700. So no token counts as decoded
 * faster than {@link DEFAULT_MIN_MS_PER_TOKEN}, and a step below that floor is
 * raised to it *before* the sums are formed: the result is a lower bound on that
 * step's true duration, which is what an unmeasurable window leaves to be said.
 */

/** One settled assistant node's contribution, as far as this reading cares. */
export interface StepSample {
  /** First token delta → final message, in ms; null when the node recorded none. */
  decodeMs: number | null
  /** Provider-reported completion tokens; null when absent or unusable. */
  outputTokens: number | null
}

/** A window reading: the steps that carried both halves, and their rate. */
export interface WindowSpeed {
  /** Decode-timed steps folded into `decodeMs` and `outputTokens`. */
  steps: number
  /** Summed decode wall time over those steps, after each step's floor. */
  decodeMs: number
  /** Summed output tokens over those steps. */
  outputTokens: number
  /**
   * Steps whose recorded decode window was shorter than their own token count
   * could have taken, so the floor raised them. A non-zero count is the honest
   * statement that this reading is a ceiling rather than a measurement: those
   * steps' windows are timing artifacts, not fast decoding.
   */
  floored: number
  /** Tokens per second over the window; null when no step carried a usable duration. */
  speed: number | null
}

/** The narrow shape this module needs from a settled assistant node. */
export interface AssistantSample {
  kind: string
  timing?: {
    firstTokenTime: number | null
    completedTime: number
  }
  usage?: unknown
}

/** A folded step: both halves present, the duration usable, the floor applied. */
interface TimedSample {
  decodeMs: number
  outputTokens: number
  floored: boolean
}

/**
 * Read one assistant node's decode duration and completion tokens.
 * @param node - a settled assistant node.
 * @returns the pair with `null` for an unrecorded half.
 */
export function stepSample(node: AssistantSample): StepSample {
  const timing = node.timing
  const decodeMs = timing !== undefined && timing.firstTokenTime !== null
    ? Math.max(0, timing.completedTime - timing.firstTokenTime)
    : null
  const usage = node.usage
  let outputTokens: number | null = null
  if (typeof usage === 'object' && usage !== null) {
    const value = (usage as { outputTokens?: unknown }).outputTokens
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) outputTokens = value
  }
  return { decodeMs, outputTokens }
}

/** Default window: the last eight decode-timed steps. */
export const DEFAULT_WINDOW_STEPS = 8

/**
 * The shortest wall time one decoded token can take, in milliseconds: 1 ms is
 * 1,000 tokens per second, which is already beyond any backend that streams to
 * this client. A step whose recorded window is shorter than
 * `outputTokens * this` spent that window emitting a burst — a tool call
 * assembled in one write — so the recorded duration measures the clock, not
 * decoding. Raise it to bound a reading tighter; a genuine step is unaffected,
 * because a real 193 tok/s step already spends 5.2 ms per token.
 */
export const DEFAULT_MIN_MS_PER_TOKEN = 1

/**
 * Read one node's contribution to the window, or null when it is not a step.
 *
 * A step counts only when both halves were recorded and the decode duration is
 * positive: a node that reported no first-token delta has no throughput to
 * derive, and a zero duration would divide the window by nothing. A usable step
 * whose window is shorter than its token count could have taken is raised to
 * that floor and flagged, rather than dropped — the tokens are real, and only
 * their duration is unknown.
 * @param node - a node from the transcript.
 * @param minMsPerToken - shortest wall time one token can take, in ms.
 * @returns the narrowed pair, or null.
 */
function sampleOf(node: AssistantSample, minMsPerToken: number): TimedSample | null {
  if (node.kind !== 'assistant') return null
  const sample = stepSample(node)
  if (sample.decodeMs === null || sample.outputTokens === null || sample.decodeMs <= 0) return null
  const floor = sample.outputTokens * minMsPerToken
  const raised = sample.decodeMs < floor
  return {
    decodeMs: raised ? floor : sample.decodeMs,
    outputTokens: sample.outputTokens,
    floored: raised,
  }
}

/**
 * Sum a retained tail.
 * @param samples - decode-timed samples, oldest first, each already floored.
 * @returns the window totals and its tokens per second.
 */
function total(samples: readonly TimedSample[]): WindowSpeed {
  let decodeMs = 0
  let outputTokens = 0
  let floored = 0
  for (const sample of samples) {
    decodeMs += sample.decodeMs
    outputTokens += sample.outputTokens
    if (sample.floored) floored += 1
  }
  return {
    steps: samples.length,
    decodeMs,
    outputTokens,
    floored,
    speed: decodeMs > 0 ? outputTokens / (decodeMs / 1_000) : null,
  }
}

/**
 * The fastest rate a decode window can imply under a floor. A figure above it
 * did not come from a window long enough to measure.
 * @param minMsPerToken - shortest wall time one token can take, in ms.
 * @returns tokens per second.
 */
export function ceilingSpeed(minMsPerToken: number = DEFAULT_MIN_MS_PER_TOKEN): number {
  return 1_000 / minMsPerToken
}

/**
 * Whether a rate is faster than decoding can be.
 *
 * The test a figure this module did not fold has to pass on its own: the
 * `sessionStats` lifetime average is summed by the projection with no per-step
 * floor at all, so it is the one reading that can still quote an impossible
 * number, and a caller displaying it is expected to ask first.
 * @param speed - tokens per second.
 * @param minMsPerToken - shortest wall time one token can take, in ms.
 * @returns true when the figure is a timing artifact rather than a speed.
 */
export function isImplausibleSpeed(
  speed: number,
  minMsPerToken: number = DEFAULT_MIN_MS_PER_TOKEN,
): boolean {
  return speed > ceilingSpeed(minMsPerToken)
}

/**
 * A reusable window fold: hand it the transcript after each publication and it
 * returns the reading, reading only what is new whenever it can.
 *
 * One instance belongs to one rendered reading (the pill keeps it for its
 * lifetime), because the reuse it performs is defined against the transcript it
 * folded last.
 */
export class WindowFold {
  /** How many decode-timed steps this reading keeps. */
  readonly limit: number

  /** The per-step floor this reading applies, in ms per token. */
  readonly minMsPerToken: number

  /** The retained tail, oldest first, at most `limit` entries. */
  #samples: TimedSample[] = []

  /** Transcript length at the end of the last fold. */
  #scanned = 0

  /** Last node of the last folded transcript; its identity is what dates the fold. */
  #last: AssistantSample | undefined

  /** The reading as of the most recent {@link WindowFold.update}. */
  #reading: WindowSpeed = { steps: 0, decodeMs: 0, outputTokens: 0, floored: 0, speed: null }

  /**
   * @param limit - decode-timed steps to keep (default {@link DEFAULT_WINDOW_STEPS}).
   * @param minMsPerToken - shortest wall time one token can take (default {@link DEFAULT_MIN_MS_PER_TOKEN}).
   */
  constructor(
    limit: number = DEFAULT_WINDOW_STEPS,
    minMsPerToken: number = DEFAULT_MIN_MS_PER_TOKEN,
  ) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new RangeError(`window limit must be a positive integer, got ${String(limit)}`)
    }
    if (!Number.isFinite(minMsPerToken) || minMsPerToken <= 0) {
      throw new RangeError(`window floor must be a positive duration in ms, got ${String(minMsPerToken)}`)
    }
    this.limit = limit
    this.minMsPerToken = minMsPerToken
  }

  /** The reading as of the most recent {@link WindowFold.update}. */
  get reading(): WindowSpeed {
    return this.#reading
  }

  /**
   * Fold the transcript, reusing what the previous fold already read when the
   * transcript only grew.
   * @param nodes - the Chat snapshot's settled nodes, in transcript order.
   * @returns the reading over the last `limit` decode-timed steps.
   */
  update(nodes: readonly AssistantSample[]): WindowSpeed {
    const appended = this.#scanned > 0
      && nodes.length >= this.#scanned
      && nodes[this.#scanned - 1] === this.#last
    if (appended) {
      for (let index = this.#scanned; index < nodes.length; index += 1) {
        const sample = sampleOf(nodes[index]!, this.minMsPerToken)
        if (sample === null) continue
        this.#samples.push(sample)
      }
      if (this.#samples.length > this.limit) {
        this.#samples.splice(0, this.#samples.length - this.limit)
      }
    } else {
      this.#samples = []
      for (let index = nodes.length - 1; index >= 0 && this.#samples.length < this.limit; index -= 1) {
        const sample = sampleOf(nodes[index]!, this.minMsPerToken)
        if (sample !== null) this.#samples.push(sample)
      }
      this.#samples.reverse()
    }
    this.#scanned = nodes.length
    this.#last = nodes.length > 0 ? nodes[nodes.length - 1] : undefined
    this.#reading = total(this.#samples)
    return this.#reading
  }
}

/**
 * Fold the last `limit` decode-timed assistant steps, walking backwards from the
 * end of `nodes` so the cost is the tail rather than the transcript.
 * @param nodes - the Chat snapshot's settled nodes, in transcript order.
 * @param limit - how many decode-timed steps to fold (default {@link DEFAULT_WINDOW_STEPS}).
 * @param minMsPerToken - shortest wall time one token can take (default {@link DEFAULT_MIN_MS_PER_TOKEN}).
 * @returns the window totals and its tokens per second.
 */
export function recentSpeed(
  nodes: readonly AssistantSample[],
  limit: number = DEFAULT_WINDOW_STEPS,
  minMsPerToken: number = DEFAULT_MIN_MS_PER_TOKEN,
): WindowSpeed {
  return new WindowFold(limit, minMsPerToken).update(nodes)
}

/**
 * The whole-session rate the shipped pill shows, from the same projection.
 *
 * Returned as stated: this figure comes from sums this module does not fold, so
 * it carries no per-step floor and may be impossible. A caller that displays it
 * is expected to test it with {@link isImplausibleSpeed} and say so rather than
 * print it as a speed.
 * @param stats - the `sessionStats` projection value, when served.
 * @returns tokens per second, or null without a decode duration.
 */
export function lifetimeSpeed(stats: { decodeMs: number; decodeTokens: number } | undefined): number | null {
  if (stats === undefined || stats.decodeMs <= 0) return null
  return stats.decodeTokens / (stats.decodeMs / 1_000)
}

/**
 * Same rounding the shipped reading uses (message-chrome.ts `formatTokensPerSecond`).
 * Copied rather than imported: ui-chat does not export it from its client entry.
 * @param tps - tokens per second.
 * @returns display digits.
 */
export function formatSpeed(tps: number): string {
  const clamped = Math.max(0, tps)
  return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10)
}
