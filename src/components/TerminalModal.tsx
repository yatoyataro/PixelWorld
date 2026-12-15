import { useCallback, useEffect, useRef, useState } from 'react';
import { PixelDialog } from './PixelDialog';
import { useExternalLink } from './ExternalLinkProvider';
import { PROFILE } from '../data/profile';
import { TerminalApp } from './TerminalApp';
import { PC_APPS, PcDesktop, type PcView } from './PcDesktop';

interface TerminalModalProps {
  open: boolean;
  initialView?: PcView;
  onClose: () => void;
  onOpenProjectInCabinet: (projectId: string) => void;
}

export function TerminalModal({
  open,
  initialView = 'desktop',
  onClose,
  onOpenProjectInCabinet,
}: TerminalModalProps) {
  const { requestExternalNavigation } = useExternalLink();
  const escapeBackRef = useRef<(() => boolean) | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const registerEscapeBack = useCallback((fn: (() => boolean) | null) => {
    escapeBackRef.current = fn;
  }, []);

  const exitNativeFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  const toggleFullscreen = useCallback(() => {
    setIsFullscreen((prev) => {
      const next = !prev;
      if (next) {
        try {
          if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
            void document.documentElement.requestFullscreen().catch(() => {});
          }
        } catch {
          // CSS full-viewport fullscreen still applies cleanly (e.g., iOS Safari)
        }
      } else {
        exitNativeFullscreen();
      }
      return next;
    });
  }, [exitNativeFullscreen]);

  // Reset fullscreen whenever modal closes
  useEffect(() => {
    if (!open) {
      setIsFullscreen(false);
      exitNativeFullscreen();
    }
  }, [open, exitNativeFullscreen]);

  // Sync if user exits native browser fullscreen via Esc / browser chrome
  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement) {
        setIsFullscreen(false);
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const handleEscapeIntercept = useCallback(() => {
    if (isFullscreen) {
      setIsFullscreen(false);
      exitNativeFullscreen();
      return true;
    }
    return escapeBackRef.current ? escapeBackRef.current() : false;
  }, [isFullscreen, exitNativeFullscreen]);

  return (
    <PixelDialog
      open={open}
      onClose={onClose}
      onEscapeIntercept={handleEscapeIntercept}
      title="KOORUI CRT WORKSTATION"
      subtitle={`YATO-OS desktop • Apps: ${PC_APPS.join(', ')}`}
      wide
      fullscreen={isFullscreen}
      headerExtra={
        <>
          <button
            type="button"
            className={`pixel-btn pixel-btn--fullscreen ${isFullscreen ? 'pixel-btn--accent' : ''}`}
            data-pc="fullscreen"
            aria-pressed={isFullscreen}
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Expand Computer to Fullscreen'}
          >
            {isFullscreen ? '⤢ Exit Full' : '⛶ Fullscreen'}
          </button>
          <button
            type="button"
            className="pixel-btn pixel-btn--subtle"
            onClick={() =>
              requestExternalNavigation(PROFILE.terminalUrl, 'External Portfolio Terminal')
            }
          >
            Visit Portfolio Terminal ↗
          </button>
        </>
      }
    >
      <PcDesktop
        key={open ? `on-${initialView}` : 'off'}
        active={open}
        initialView={initialView}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        onClose={onClose}
        registerEscapeBack={registerEscapeBack}
        renderTerminal={() => (
          <TerminalApp onOpenProjectInCabinet={onOpenProjectInCabinet} />
        )}
      />
    </PixelDialog>
  );
}
