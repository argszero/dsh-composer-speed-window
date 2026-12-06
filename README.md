# @argszero/dsh-composer-speed-window

A composer reading of **decode speed over the last eight steps**, beside the lifetime average the shipped pill already shows. Answers [deepseek-harness discussion #14297](https://github.com/deepseek-ai/deepseek-harness/discussions/14297).

## The gap it answers

The composer's `activity` pill divides the session's whole decode time into its whole output tokens (`StatsPills.tsx`, `decodeSpeed`). That is what `sessionStats` states about itself — whole-log figures, independent of how much history a client has paged in (`sessionStats` `types.ts`) — so on a long conversation the reading can only fall: an early slow stretch stays in the numerator forever.

A window is a different question, and it is answerable on the client: every settled assistant node carries `timing.firstTokenTime`, `timing.completedTime` and `usage.outputTokens`, which is exactly what `assistantStepReading` (`ui-chat` `contract/turn-metrics.ts:34-43`) reads.

## The rate it will not print

A window bounds the **scope** of the sum; it does not by itself bound the **rate**.
A step that ends in a tool call reports its tokens in one burst, so its decode
window collapses toward the clock's resolution while its token count is real — and
a sum that adds those tokens to a denominator which barely grew leaves the range of
any backend. Eight such steps (400 tokens, 30 ms each) fold to 3,200 tokens /
240 ms = **13,333 tok/s**, which is the same shape
[discussion #15009](https://github.com/deepseek-ai/deepseek-harness/discussions/15009)
measured at 12,700 on the shipped pill. A window alone did not fix that; 0.1.0
inherited it.

So the fold floors **each step** before the sums are formed: no token counts as
decoded faster than `DEFAULT_MIN_MS_PER_TOKEN` (1 ms, i.e. 1,000 tok/s), and a step
whose window is shorter than its own token count needs is raised to that floor.
The raised count comes back as `WindowSpeed.floored`, and the tooltip says so when
it is non-zero.

Raised rather than dropped, because the tokens are real and only their duration is
unknown: the floor is a lower bound on that duration, which is what an unmeasurable
window leaves to be said. Applied per step, so a slow step cannot lend its generous
window to a burst beside it. A genuine step is untouched — 193 tok/s already spends
5.2 ms per token, five times the floor.

The lifetime figure in the tooltip is the `sessionStats` sum, which this plugin does
not fold and therefore cannot floor. It is tested instead, with
`isImplausibleSpeed`: above the same ceiling it is reported as a figure faster than
any decode rather than printed as a speed beside the window reading.

## What it adds

One new `conversation.composer.dock` entry, id `window-speed`, `order` 2 — so it sits after the shipped `activity` (order 0) and `usage` (order 1) pills. It replaces nothing: `ui-chat/README.md` states the rule this uses ("A new id adds a control"), and a new id at a distinct order cannot collide with another registrant's cell. Disable the row and the dock is exactly as it shipped.

The label is the window rate and the steps it covers; the full reading, in the tooltip, carries both figures so the two can be read against each other:

```
86 tok/s · 8 steps        (label)
Last 8 steps: 86 tok/s — lifetime average 22 tok/s    (tooltip)
```

A session whose steps carry no decode duration yet shows nothing at all rather than a zero.

## Cost

Two properties keep the fold off the transcript — the cost the discussion's author flagged as perceptible on a 2.4M-token session:

- **A first fold reads the tail.** It walks backwards from the end of the node list and stops once it holds eight decode-timed steps.
- **A later fold reads only what arrived.** A snapshot publication preserves the identity of an unchanged node list, so the pill compares the list it is handed with the one it folded last and reads only the nodes added since. A publication that leaves that list unchanged — a stream delta, say — costs nothing.

A list that was re-paged (shorter, or with a different node where the previous fold ended) is folded from the tail again, so a stale cache cannot survive as a wrong number. The shipped `deriveStats` fallback instead folds every loaded node on each render.

`test/window.spec.mjs` asserts the cost properties by counting *which* nodes the
fold read, because comparing totals cannot tell a tail walk from a full fold, and
asserts the floor by its effect on the totals. Both halves are checked against a
mutation arm rather than asserted as a hope:

- **A fold that reads the whole list, then takes the last eight** — same numbers
  for any transcript — fails the tail-walk assertion: 14/15. That arm is the only
  one that can tell the two apart, which is why it counts *which* nodes were read
  instead of what the totals came out to.
- **The fold with its floor removed** leaves the controls passing (a genuine step,
  the ceiling function, the constructor) and the three floor arms failing: 12/15.

## Status

The repository above is live and installable **from git today**; the **npm
publication is pending**, so the bare package name does not resolve yet. Both forms
are below.

## Install

From git — this works now:

```sh
dsh plugin add github:argszero/dsh-composer-speed-window#v0.1.1
```

Pin the tag rather than the branch. The entry files the package needs (`lib/`) are
committed, because a package installed from git is never built for you: `dsh plugin
add` runs pnpm, which refuses a git dependency that declares an install hook.

Once the npm publication lands:

```sh
dsh plugin add @argszero/dsh-composer-speed-window
```

The package mounts a cordis row from its own `cordis.patch.yml`; the browser half is discovered through `dsh.client` (`platform: web`), the same row that mounts the node half. Inside a bundle whose patch already has rows, add the `insert` entry instead of a second document:

```yaml
- insert:
    - id: composer-speed-window
      name: '@argszero/dsh-composer-speed-window'
```

To remove the reading:

```yaml
- set:
    - id: composer-speed-window
      disabled: true
```

## What it does not do

- **The statistics dialog is untouched.** Its speed row is `stats.dialog.speed`, the same whole-log figure the shipped pill shows; this plugin adds a reading beside it rather than changing what that dialog means. A replacement (same id `activity`, same `order` 0, lower `priority`) is a bigger decision, and it belongs to whoever decides the core figure's scope.
- **It does not add fields to `sessionStats`.** That projection states its scope in its own type; a window field there is a core decision.
- **The window size is fixed at eight steps.** No configuration: a plugin config would have to round-trip through the Host's volatile-field channel for a constant that reads fine at eight.

## Compatibility

Browser half against `@deepseek-ai/dsh-client-*@0.2.3-alpha.2`; node half is inert. The peer range is the Cordis line the harness vendors.
