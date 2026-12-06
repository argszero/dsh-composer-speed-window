/**
 * The window-speed control: a `conversation.composer.dock` list entry beside the
 * shipped `activity` and `usage` pills, reading the last N decode-timed steps so
 * the figure can rise again on a long conversation, with the lifetime average in
 * its tooltip for contrast.
 *
 * A new id rather than a replacement: the shipped pill's lifetime figure is the
 * one `sessionStats` states, and the two readings answer different questions.
 * Registering this id leaves both shipped pills exactly where they are.
 */
import type { UseProjection } from '@deepseek-ai/dsh-api-session-controller/client';
import type { SnapshotSelectorHook } from '@deepseek-ai/dsh-client-ui-slots';
import type { ChatSnapshot } from '@deepseek-ai/dsh-client-ui-chat/client';
import type { SpeedWindowKey } from './locales';
/** The dock entry id this control carries as `data-composer-stat`. */
export declare const STAT_ID = "window-speed";
/** Props this entry receives: the dock's locale seat plus the session standard props. */
export interface RecentSpeedPillProps {
    useChat: SnapshotSelectorHook<ChatSnapshot>;
    useProjection: UseProjection;
    t: (key: SpeedWindowKey, params?: Record<string, string | number>) => string;
    /** Window size; the plugin never configures it, so only a test passes one. */
    steps?: number;
}
/**
 * Render the window reading.
 * @param props - dock entry props.
 * @returns the reading, or null before any step carried a decode duration.
 */
export declare const RecentSpeedPill: import("react").NamedExoticComponent<RecentSpeedPillProps>;
