import { useEffect, useState, useCallback } from 'react';
import type { PortraitMood } from '../world/playerAtlas';
import { PlayerPortrait } from './PlayerPortrait';
import { MinchuPortrait } from './MinchuPortrait';

export const DEFAULT_HELPER_TEXT =
  'Welcome to my cozy setup! Walk with WASD / Arrow keys (Shift to sprint) or click any object to explore my portfolio.';

export const TOUCH_HELPER_TEXT =
  'Welcome to my cozy setup! Use the stick or tap anywhere to walk, and tap any object to explore my portfolio.';

interface DialogueBoxProps {
  speaker: string;
  text: string;
  isCat?: boolean;
  mood?: PortraitMood;
  isTemporary: boolean;
  minimized: boolean;
  onToggleMinimize: () => void;
  onDismissTemp: () => void;
  nearbyTarget: { id: string; label: string; actionHint: string } | null;
  onInteractNearby: () => void;
}

export function DialogueBox({
  speaker,
  text,
  isCat = false,
  mood = 'wave',
  isTemporary,
  minimized,
  onToggleMinimize,
  onDismissTemp,
  nearbyTarget,
  onInteractNearby,
}: DialogueBoxProps) {
  const [visibleChars, setVisibleChars] = useState(text.length);

  useEffect(() => {
    const reduce =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!isTemporary || reduce) {
      setVisibleChars(text.length);
      return;
    }
    setVisibleChars(0);
    if (!text) return;
    const id = window.setInterval(() => {
      setVisibleChars((prev) => {
        if (prev >= text.length) {
          window.clearInterval(id);
          return prev;
        }
        return prev + 2;
      });
    }, 16);
    return () => window.clearInterval(id);
  }, [text, isTemporary]);

  const shown = text.slice(0, visibleChars);
  const finished = visibleChars >= text.length;

  // Keyboard dismissal for temporary dialogues (Space/Enter when finished).
  // Never hijack keys with a legitimate target elsewhere: a button fires its
  // click as the default action of Space/Enter, so preventDefault here would
  // cancel that click (the desktop shell made this the default keyboard path —
  // review Y1), editable fields need their characters (DB-1), and while a modal
  // is open the dialogue is behind it and keys belong there.
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (!isTemporary || !finished) return;
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('button, a, select, summary, [role="button"], [contenteditable]')
      ) {
        return;
      }
      if (document.querySelector('dialog[open]')) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        onDismissTemp();
      }
    },
    [isTemporary, finished, onDismissTemp]
  );

  useEffect(() => {
    if (!isTemporary) return;
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTemporary, handleKeyDown]);

  if (minimized && !isTemporary) {
    return (
      <div className="dialogue-minimized">
        {nearbyTarget && (
          <button
            type="button"
            className="pixel-btn pixel-btn--accent"
            onClick={onInteractNearby}
          >
            [E] {nearbyTarget.actionHint}
          </button>
        )}
        <button
          type="button"
          className="pixel-btn pixel-btn--subtle"
          onClick={onToggleMinimize}
          aria-label="Show dialogue bar"
        >
          💬 Show Bar
        </button>
      </div>
    );
  }

  const handleBoxClick = () => {
    if (!finished) {
      setVisibleChars(text.length);
    } else if (isTemporary) {
      onDismissTemp();
    }
  };

  return (
    <aside className="dialogue-wrap">
      {/* Announce completed temporary dialogue once instead of spamming screen readers every 16ms typewriter tick. */}
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {isTemporary ? `${speaker}: ${text}` : ''}
      </span>
      <div
        className={`dialogue-box ${isTemporary ? 'dialogue-box--active' : 'dialogue-box--slim'}`}
        data-dialogue-state={isTemporary ? (finished ? 'ready' : 'typing') : 'idle'}
        onClick={handleBoxClick}
      >
        {isTemporary && (
          <div className="dialogue-box__portrait-wrap">
            {isCat ? (
              <MinchuPortrait mood={mood} className="dialogue-box__portrait" />
            ) : (
              <PlayerPortrait mood={mood} className="dialogue-box__portrait" />
            )}
          </div>
        )}

        <div className="dialogue-box__content">
          {isTemporary && (
            <div className="dialogue-box__top">
              <span className={`dialogue-box__speaker ${isCat ? 'dialogue-box__speaker--cat' : ''}`}>
                {speaker}
              </span>
              <span className="dialogue-box__controls-hint">
                {finished ? 'Space/Enter or click to dismiss' : 'Click to finish'}
              </span>
            </div>
          )}
          <p className="dialogue-box__text">{shown}</p>
        </div>

        <div className="dialogue-box__right">
          {nearbyTarget && (
            <button
              type="button"
              className="pixel-btn pixel-btn--accent dialogue-box__action"
              onClick={(e) => {
                e.stopPropagation();
                onInteractNearby();
              }}
            >
              [E] {nearbyTarget.actionHint}
            </button>
          )}
          {isTemporary ? (
            <button
              type="button"
              className="dialogue-box__mini-btn"
              onClick={(e) => {
                e.stopPropagation();
                onDismissTemp();
              }}
              aria-label="Dismiss dialogue"
              title="Dismiss"
            >
              ✕
            </button>
          ) : (
            <button
              type="button"
              className="dialogue-box__mini-btn"
              onClick={(e) => {
                e.stopPropagation();
                onToggleMinimize();
              }}
              aria-label="Hide dialogue bar"
              title="Hide bar"
            >
              ▾
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
