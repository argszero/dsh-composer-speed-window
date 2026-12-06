/** Copy for the window reading, one namespace registered per language. */

/** Locale namespace this plugin's copy lives under. */
export const NS = 'composer-speed-window'

/** Every key this namespace carries; each language supplies all of them. */
export type SpeedWindowKey =
  | 'window.reading'
  | 'window.full'
  | 'window.fullNoLifetime'
  | 'window.fullFloored'
  | 'window.fullNoLifetimeFloored'
  | 'window.fullImplausible'

/** One language's dictionary. */
export type SpeedWindowDict = Record<SpeedWindowKey, string>

export const en: SpeedWindowDict = {
  'window.reading': '{speed} tok/s · {steps}',
  'window.full': 'Last {steps} steps: {speed} tok/s — lifetime average {lifetime} tok/s',
  'window.fullNoLifetime': 'Last {steps} steps: {speed} tok/s',
  'window.fullFloored':
    'Last {steps} steps: {speed} tok/s — lifetime average {lifetime} tok/s ({floored} step(s) capped at {ceiling} tok/s)',
  'window.fullNoLifetimeFloored':
    'Last {steps} steps: {speed} tok/s ({floored} step(s) capped at {ceiling} tok/s)',
  'window.fullImplausible':
    'Last {steps} steps: {speed} tok/s — the lifetime figure reads {lifetime} tok/s, which is faster than any decode',
}

export const zh: SpeedWindowDict = {
  'window.reading': '{speed} tok/s · {steps} 步',
  'window.full': '最近 {steps} 步：{speed} tok/s —— 全程平均 {lifetime} tok/s',
  'window.fullNoLifetime': '最近 {steps} 步：{speed} tok/s',
  'window.fullFloored':
    '最近 {steps} 步：{speed} tok/s —— 全程平均 {lifetime} tok/s（{floored} 步按 {ceiling} tok/s 封顶）',
  'window.fullNoLifetimeFloored':
    '最近 {steps} 步：{speed} tok/s（{floored} 步按 {ceiling} tok/s 封顶）',
  'window.fullImplausible':
    '最近 {steps} 步：{speed} tok/s —— 全程平均显示 {lifetime} tok/s，快过任何解码',
}
