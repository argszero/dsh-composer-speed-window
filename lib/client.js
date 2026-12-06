window.__ModuleLoader__.load({ id: "@argszero/dsh-composer-speed-window", factory: (require) => {
var module = { exports: {} }; var exports = module.exports;
"use strict";
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/client/index.ts
var index_exports = {};
__export(index_exports, {
  DEFAULT_MIN_MS_PER_TOKEN: () => DEFAULT_MIN_MS_PER_TOKEN,
  DEFAULT_WINDOW_STEPS: () => DEFAULT_WINDOW_STEPS,
  RecentSpeedPill: () => RecentSpeedPill,
  STAT_ID: () => STAT_ID,
  apply: () => apply,
  ceilingSpeed: () => ceilingSpeed,
  formatSpeed: () => formatSpeed,
  inject: () => inject,
  isImplausibleSpeed: () => isImplausibleSpeed,
  lifetimeSpeed: () => lifetimeSpeed,
  recentSpeed: () => recentSpeed,
  stepSample: () => stepSample
});
module.exports = __toCommonJS(index_exports);

// src/client/RecentSpeedPill.tsx
var import_react = require("react");

// src/client/window.ts
function stepSample(node) {
  const timing = node.timing;
  const decodeMs = timing !== void 0 && timing.firstTokenTime !== null ? Math.max(0, timing.completedTime - timing.firstTokenTime) : null;
  const usage = node.usage;
  let outputTokens = null;
  if (typeof usage === "object" && usage !== null) {
    const value = usage.outputTokens;
    if (typeof value === "number" && Number.isFinite(value) && value >= 0) outputTokens = value;
  }
  return { decodeMs, outputTokens };
}
var DEFAULT_WINDOW_STEPS = 8;
var DEFAULT_MIN_MS_PER_TOKEN = 1;
function sampleOf(node, minMsPerToken) {
  if (node.kind !== "assistant") return null;
  const sample = stepSample(node);
  if (sample.decodeMs === null || sample.outputTokens === null || sample.decodeMs <= 0) return null;
  const floor = sample.outputTokens * minMsPerToken;
  const raised = sample.decodeMs < floor;
  return {
    decodeMs: raised ? floor : sample.decodeMs,
    outputTokens: sample.outputTokens,
    floored: raised
  };
}
function total(samples) {
  let decodeMs = 0;
  let outputTokens = 0;
  let floored = 0;
  for (const sample of samples) {
    decodeMs += sample.decodeMs;
    outputTokens += sample.outputTokens;
    if (sample.floored) floored += 1;
  }
  return {
    steps: samples.length,
    decodeMs,
    outputTokens,
    floored,
    speed: decodeMs > 0 ? outputTokens / (decodeMs / 1e3) : null
  };
}
function ceilingSpeed(minMsPerToken = DEFAULT_MIN_MS_PER_TOKEN) {
  return 1e3 / minMsPerToken;
}
function isImplausibleSpeed(speed, minMsPerToken = DEFAULT_MIN_MS_PER_TOKEN) {
  return speed > ceilingSpeed(minMsPerToken);
}
var WindowFold = class {
  /** How many decode-timed steps this reading keeps. */
  limit;
  /** The per-step floor this reading applies, in ms per token. */
  minMsPerToken;
  /** The retained tail, oldest first, at most `limit` entries. */
  #samples = [];
  /** Transcript length at the end of the last fold. */
  #scanned = 0;
  /** Last node of the last folded transcript; its identity is what dates the fold. */
  #last;
  /** The reading as of the most recent {@link WindowFold.update}. */
  #reading = { steps: 0, decodeMs: 0, outputTokens: 0, floored: 0, speed: null };
  /**
   * @param limit - decode-timed steps to keep (default {@link DEFAULT_WINDOW_STEPS}).
   * @param minMsPerToken - shortest wall time one token can take (default {@link DEFAULT_MIN_MS_PER_TOKEN}).
   */
  constructor(limit = DEFAULT_WINDOW_STEPS, minMsPerToken = DEFAULT_MIN_MS_PER_TOKEN) {
    if (!Number.isInteger(limit) || limit < 1) {
      throw new RangeError(`window limit must be a positive integer, got ${String(limit)}`);
    }
    if (!Number.isFinite(minMsPerToken) || minMsPerToken <= 0) {
      throw new RangeError(`window floor must be a positive duration in ms, got ${String(minMsPerToken)}`);
    }
    this.limit = limit;
    this.minMsPerToken = minMsPerToken;
  }
  /** The reading as of the most recent {@link WindowFold.update}. */
  get reading() {
    return this.#reading;
  }
  /**
   * Fold the transcript, reusing what the previous fold already read when the
   * transcript only grew.
   * @param nodes - the Chat snapshot's settled nodes, in transcript order.
   * @returns the reading over the last `limit` decode-timed steps.
   */
  update(nodes) {
    const appended = this.#scanned > 0 && nodes.length >= this.#scanned && nodes[this.#scanned - 1] === this.#last;
    if (appended) {
      for (let index = this.#scanned; index < nodes.length; index += 1) {
        const sample = sampleOf(nodes[index], this.minMsPerToken);
        if (sample === null) continue;
        this.#samples.push(sample);
      }
      if (this.#samples.length > this.limit) {
        this.#samples.splice(0, this.#samples.length - this.limit);
      }
    } else {
      this.#samples = [];
      for (let index = nodes.length - 1; index >= 0 && this.#samples.length < this.limit; index -= 1) {
        const sample = sampleOf(nodes[index], this.minMsPerToken);
        if (sample !== null) this.#samples.push(sample);
      }
      this.#samples.reverse();
    }
    this.#scanned = nodes.length;
    this.#last = nodes.length > 0 ? nodes[nodes.length - 1] : void 0;
    this.#reading = total(this.#samples);
    return this.#reading;
  }
};
function recentSpeed(nodes, limit = DEFAULT_WINDOW_STEPS, minMsPerToken = DEFAULT_MIN_MS_PER_TOKEN) {
  return new WindowFold(limit, minMsPerToken).update(nodes);
}
function lifetimeSpeed(stats) {
  if (stats === void 0 || stats.decodeMs <= 0) return null;
  return stats.decodeTokens / (stats.decodeMs / 1e3);
}
function formatSpeed(tps) {
  const clamped = Math.max(0, tps);
  return clamped >= 10 ? String(Math.round(clamped)) : String(Math.round(clamped * 10) / 10);
}

// src/client/RecentSpeedPill.tsx
var import_jsx_runtime = require("react/jsx-runtime");
var STAT_ID = "window-speed";
var RecentSpeedPill = (0, import_react.memo)(function RecentSpeedPill2({
  useChat,
  useProjection,
  t,
  steps = DEFAULT_WINDOW_STEPS
}) {
  const nodes = useChat((snapshot) => snapshot.legacy.nodes);
  const foldRef = (0, import_react.useRef)(null);
  const window = (0, import_react.useMemo)(() => {
    let fold = foldRef.current;
    if (fold === null || fold.limit !== steps) {
      fold = new WindowFold(steps);
      foldRef.current = fold;
    }
    return fold.update(nodes);
  }, [nodes, steps]);
  const stats = useProjection("sessionStats");
  const lifetime = lifetimeSpeed(stats ?? void 0);
  if (window.speed === null) return null;
  const speed = formatSpeed(window.speed);
  if (lifetime !== null && isImplausibleSpeed(lifetime)) {
    const text2 = t("window.fullImplausible", {
      steps: window.steps,
      speed,
      lifetime: formatSpeed(lifetime)
    });
    return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-composer-stat": STAT_ID, title: text2, children: t("window.reading", { speed, steps: window.steps }) });
  }
  const floored = window.floored > 0 ? { floored: window.floored, ceiling: formatSpeed(ceilingSpeed()) } : void 0;
  const text = lifetime === null ? floored === void 0 ? t("window.fullNoLifetime", { steps: window.steps, speed }) : t("window.fullNoLifetimeFloored", { steps: window.steps, speed, ...floored }) : floored === void 0 ? t("window.full", { steps: window.steps, speed, lifetime: formatSpeed(lifetime) }) : t("window.fullFloored", {
    steps: window.steps,
    speed,
    lifetime: formatSpeed(lifetime),
    ...floored
  });
  const label = t("window.reading", { speed, steps: window.steps });
  return /* @__PURE__ */ (0, import_jsx_runtime.jsx)("span", { "data-composer-stat": STAT_ID, title: text, children: label });
});

// src/client/locales.ts
var NS = "composer-speed-window";
var en = {
  "window.reading": "{speed} tok/s \xB7 {steps}",
  "window.full": "Last {steps} steps: {speed} tok/s \u2014 lifetime average {lifetime} tok/s",
  "window.fullNoLifetime": "Last {steps} steps: {speed} tok/s",
  "window.fullFloored": "Last {steps} steps: {speed} tok/s \u2014 lifetime average {lifetime} tok/s ({floored} step(s) capped at {ceiling} tok/s)",
  "window.fullNoLifetimeFloored": "Last {steps} steps: {speed} tok/s ({floored} step(s) capped at {ceiling} tok/s)",
  "window.fullImplausible": "Last {steps} steps: {speed} tok/s \u2014 the lifetime figure reads {lifetime} tok/s, which is faster than any decode"
};
var zh = {
  "window.reading": "{speed} tok/s \xB7 {steps} \u6B65",
  "window.full": "\u6700\u8FD1 {steps} \u6B65\uFF1A{speed} tok/s \u2014\u2014 \u5168\u7A0B\u5E73\u5747 {lifetime} tok/s",
  "window.fullNoLifetime": "\u6700\u8FD1 {steps} \u6B65\uFF1A{speed} tok/s",
  "window.fullFloored": "\u6700\u8FD1 {steps} \u6B65\uFF1A{speed} tok/s \u2014\u2014 \u5168\u7A0B\u5E73\u5747 {lifetime} tok/s\uFF08{floored} \u6B65\u6309 {ceiling} tok/s \u5C01\u9876\uFF09",
  "window.fullNoLifetimeFloored": "\u6700\u8FD1 {steps} \u6B65\uFF1A{speed} tok/s\uFF08{floored} \u6B65\u6309 {ceiling} tok/s \u5C01\u9876\uFF09",
  "window.fullImplausible": "\u6700\u8FD1 {steps} \u6B65\uFF1A{speed} tok/s \u2014\u2014 \u5168\u7A0B\u5E73\u5747\u663E\u793A {lifetime} tok/s\uFF0C\u5FEB\u8FC7\u4EFB\u4F55\u89E3\u7801"
};

// src/client/index.ts
var DOCK = "conversation.composer.dock";
var inject = ["slots", "locale"];
function apply(ctx) {
  ctx.effect(() => ctx.locale.register(NS, { zh, en }), "composer-speed-window: dictionaries");
  ctx.slots.inject(DOCK, function* () {
    yield ctx.slots.register({
      name: DOCK,
      id: STAT_ID,
      order: 2,
      priority: 0,
      locale: NS
    }, RecentSpeedPill);
  });
}
return module.exports; } });
