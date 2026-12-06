/**
 * Browser half of `@argszero/dsh-composer-speed-window`.
 *
 * One contribution, into a seat that already exists: `ui-conversation` declares
 * `conversation.composer.dock` as a `list`, session-scoped slot, and `ui-chat`
 * fills it with two entries — `activity` (order 0) and `usage` (order 1). The
 * project's written rule (ui-chat/README.md: "A new id adds a control") is what
 * this plugin uses: a third entry under its own id, at order 2, so both shipped
 * pills keep their place and their lifetime figure.
 *
 * Two rules the wiring keeps:
 *
 * - **Registration waits for the declaration.** `slots.register` throws into an
 *   undeclared seat, so the entry is minted inside `slots.inject`, which re-runs
 *   when the declaring entry collapses and returns — load order stops mattering.
 * - **Nothing is shadowed.** A new id at a distinct `order` cannot clash with
 *   another registrant's cell, so mounting this plugin never changes what the
 *   shipped pills show.
 *
 * @module @argszero/dsh-composer-speed-window/client
 */
import type { Context as ClientContext } from '@deepseek-ai/cordis';
import type { SpeedWindowKey } from './locales';
declare module '@deepseek-ai/dsh-client-ui-slots' {
    interface LocaleNamespaceMap {
        /** Composer window-speed copy. */
        'composer-speed-window': SpeedWindowKey;
    }
}
/** Services this browser half needs: the Slot registry and the locale seat. */
export declare const inject: string[];
/**
 * Client plugin body: register the dictionaries, then the dock entry.
 * @param ctx - client root context.
 */
export declare function apply(ctx: ClientContext): void;
export { RecentSpeedPill, STAT_ID } from './RecentSpeedPill';
export { DEFAULT_MIN_MS_PER_TOKEN, DEFAULT_WINDOW_STEPS, ceilingSpeed, formatSpeed, isImplausibleSpeed, lifetimeSpeed, recentSpeed, stepSample, } from './window';
export type { StepSample, WindowSpeed } from './window';
