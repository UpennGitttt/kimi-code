import { PRODUCT_NAME } from '#/constant/app';
import { MOON_SPINNER_FRAMES } from '#/tui/constant/rendering';
import {
  MAX_TERMINAL_TITLE_LENGTH,
  TERMINAL_TITLE_ACTION_REQUIRED_PREFIX,
  TERMINAL_TITLE_TICK_THROTTLE_MS,
  TERMINAL_TITLE_WORKING_GLYPH_REST,
} from '#/tui/constant/terminal';

/**
 * Compact runtime states rendered into the OSC 0 terminal title. Unlike the
 * OSC 9;4 progress signal, the title survives terminal multiplexers (zellij
 * reparents it into the pane title), so this is the channel that keeps the
 * agent status visible there.
 */
export type TerminalTitleStatus = 'working' | 'action-required' | 'idle';

/** Frame a turn starts on and a quiet terminal rests on: the half-lit moon. */
const REST_INDEX = Math.max(0, MOON_SPINNER_FRAMES.indexOf(TERMINAL_TITLE_WORKING_GLYPH_REST));

/**
 * Frame/throttle state machine behind the working title's moon indicator.
 * Deliberately timer-free: frames are driven by the session event stream (one
 * tick per event, throttled), so a long quiet tool call rests on the current
 * frame instead of burning an interval, while a streaming turn spins the moon
 * at event cadence.
 */
export class TerminalTitleTicker {
  private frameIndex = REST_INDEX;
  private lastTickAt = 0;
  private lastStatus: TerminalTitleStatus = 'idle';

  /**
   * Returns the working glyph for the current frame. A transition into
   * `working` restarts the cycle on the rest frame and counts as a recent
   * tick, so the first event-driven frame lands a beat later.
   */
  transition(status: TerminalTitleStatus, now: number): string {
    if (status === 'working' && this.lastStatus !== 'working') {
      this.frameIndex = REST_INDEX;
      this.lastTickAt = now;
    }
    this.lastStatus = status;
    return MOON_SPINNER_FRAMES[this.frameIndex] ?? TERMINAL_TITLE_WORKING_GLYPH_REST;
  }

  /**
   * Advances the moon one frame when the throttle window has passed. Returns
   * null when the title does not need a rewrite (idle, or within the window).
   */
  tick(status: TerminalTitleStatus, now: number): string | null {
    if (status !== 'working') {
      this.lastStatus = status;
      return null;
    }
    if (now - this.lastTickAt < TERMINAL_TITLE_TICK_THROTTLE_MS) return null;
    this.lastTickAt = now;
    this.frameIndex = (this.frameIndex + 1) % MOON_SPINNER_FRAMES.length;
    this.lastStatus = status;
    return MOON_SPINNER_FRAMES[this.frameIndex] ?? TERMINAL_TITLE_WORKING_GLYPH_REST;
  }
}

/**
 * Session titles are model- or user-generated text embedded in an OSC escape
 * sequence. Drop control/format characters and collapse whitespace so the
 * sequence cannot be terminated early or rendered misleadingly.
 */
export function sanitizeTerminalTitle(text: string): string {
  // Whitespace runs collapse first so tabs/newlines become single spaces;
  // the remaining control/format characters are dropped, not spaced.
  return text.replaceAll(/\s+/g, ' ').replaceAll(/[\p{Cc}\p{Cf}]/gu, '').trim();
}

/** The static part of the title: the sanitized session title, or the product
 * name while the session is unnamed. */
export function terminalTitleLabel(sessionTitle?: string | null): string {
  const trimmed = sanitizeTerminalTitle(sessionTitle ?? '');
  return trimmed.length > 0 ? trimmed.slice(0, MAX_TERMINAL_TITLE_LENGTH) : PRODUCT_NAME;
}

export function buildTerminalTitle(label: string, status: 'idle' | 'action-required'): string;
export function buildTerminalTitle(label: string, status: 'working', workingGlyph: string): string;
export function buildTerminalTitle(
  label: string,
  status: TerminalTitleStatus,
  workingGlyph?: string,
): string {
  switch (status) {
    case 'working':
      return `${workingGlyph ?? TERMINAL_TITLE_WORKING_GLYPH_REST} Working · ${label}`;
    case 'action-required':
      return `${TERMINAL_TITLE_ACTION_REQUIRED_PREFIX}${label}`;
    case 'idle':
      return label;
  }
}
