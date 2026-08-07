import { describe, expect, it } from 'vitest';

import {
  buildTerminalTitle,
  sanitizeTerminalTitle,
  terminalTitleLabel,
  TerminalTitleTicker,
} from '#/tui/utils/terminal-title';

describe('sanitizeTerminalTitle', () => {
  it('strips control characters and collapses whitespace', () => {
    expect(sanitizeTerminalTitle('  Fix\tlogin\npage  ')).toBe('Fix login page');
    expect(sanitizeTerminalTitle('title\u001B]0;injected\u0007')).toBe('title]0;injected');
  });

  it('strips invisible format characters', () => {
    expect(sanitizeTerminalTitle('Pro‍ject‌ Title')).toBe('Project Title');
  });
});

describe('terminalTitleLabel', () => {
  it('falls back to the product name when the session is unnamed', () => {
    expect(terminalTitleLabel(undefined)).toBe('Kimi Code');
    expect(terminalTitleLabel('   ')).toBe('Kimi Code');
  });

  it('truncates long session titles', () => {
    expect(terminalTitleLabel('x'.repeat(64))).toBe('x'.repeat(32));
  });
});

describe('buildTerminalTitle', () => {
  it('leaves the label bare when idle', () => {
    expect(buildTerminalTitle('Fix login page', 'idle')).toBe('Fix login page');
  });

  it('prefixes the label with the working glyph', () => {
    expect(buildTerminalTitle('Fix login page', 'working', '🌓')).toBe('🌓 Working · Fix login page');
    expect(buildTerminalTitle('Fix login page', 'working', '🌖')).toBe('🌖 Working · Fix login page');
  });

  it('prefixes the label when action is required', () => {
    expect(buildTerminalTitle('Fix login page', 'action-required')).toBe(
      '[ ! ] Action Required · Fix login page',
    );
  });
});

describe('TerminalTitleTicker', () => {
  it('starts every working stretch on the half-lit rest frame', () => {
    const ticker = new TerminalTitleTicker();
    expect(ticker.transition('working', 1_000)).toBe('🌓');
  });

  it('advances one frame per tick past the throttle window', () => {
    const ticker = new TerminalTitleTicker();
    ticker.transition('working', 1_000);
    // Inside the window counted from the transition: no advance.
    expect(ticker.tick('working', 1_050)).toBeNull();
    expect(ticker.tick('working', 1_200)).toBe('🌔');
    expect(ticker.tick('working', 1_400)).toBe('🌕');
  });

  it('does not tick outside the working state', () => {
    const ticker = new TerminalTitleTicker();
    ticker.transition('working', 1_000);
    expect(ticker.tick('idle', 2_000)).toBeNull();
    expect(ticker.tick('action-required', 3_000)).toBeNull();
  });

  it('restarts the cycle when a fresh turn begins', () => {
    const ticker = new TerminalTitleTicker();
    ticker.transition('working', 1_000);
    ticker.tick('working', 1_200);
    ticker.tick('working', 1_400);
    ticker.transition('idle', 1_500);
    expect(ticker.transition('working', 2_000)).toBe('🌓');
  });
});
