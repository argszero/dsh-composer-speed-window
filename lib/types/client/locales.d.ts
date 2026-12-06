/** Copy for the window reading, one namespace registered per language. */
/** Locale namespace this plugin's copy lives under. */
export declare const NS = "composer-speed-window";
/** Every key this namespace carries; each language supplies all of them. */
export type SpeedWindowKey = 'window.reading' | 'window.full' | 'window.fullNoLifetime' | 'window.fullFloored' | 'window.fullNoLifetimeFloored' | 'window.fullImplausible';
/** One language's dictionary. */
export type SpeedWindowDict = Record<SpeedWindowKey, string>;
export declare const en: SpeedWindowDict;
export declare const zh: SpeedWindowDict;
