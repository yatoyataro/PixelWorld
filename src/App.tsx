import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ModalType } from './data/zones';
import type { PortraitMood } from './world/playerAtlas';
import type { PixelWorldEngine } from './world/PixelWorldEngine';
import { startZonePreload, type PreloadHandle } from './world/assetPreloader';
import { PROJECTS } from './data/projects';
import { PROFILE } from './data/profile';
import { BEDROOM_ZONE } from './world/zones/bedroomZone';
import { ExternalLinkProvider } from './components/ExternalLinkProvider';
import { HudBar } from './components/HudBar';
import { DEFAULT_HELPER_TEXT, DialogueBox } from './components/DialogueBox';
import { TouchControls } from './components/TouchControls';
import { LoadingScreen } from './components/LoadingScreen';

const TerminalModal = lazy(() =>
  import('./components/TerminalModal').then((m) => ({ default: m.TerminalModal }))
);
const FilingCabinetModal = lazy(() =>
  import('./components/FilingCabinetModal').then((m) => ({ default: m.FilingCabinetModal }))
);
const BookshelfModal = lazy(() =>
  import('./components/BookshelfModal').then((m) => ({ default: m.BookshelfModal }))
);
const AboutModal = lazy(() =>
  import('./components/AboutModal').then((m) => ({ default: m.AboutModal }))
);
const CertificationsModal = lazy(() =>
  import('./components/CertificationsModal').then((m) => ({ default: m.CertificationsModal }))
);

interface TemporaryDialogue {
  speaker: string;
  text: string;
  isCat: boolean;
  mood: PortraitMood;
}

type BootPhase = 'loading' | 'intro' | 'playing';

// Example slugs in ambient chatter derive from the data modules (same audit-M4
// class as the terminal copy) so they can't drift from real ids.
const EXAMPLE_PROJECT_SLUG = PROJECTS[0]?.id ?? 'project';
const EXAMPLE_SKILL_NAME =
  PROFILE.skills[0]?.items[0]?.split(' ')[0].toLowerCase() ?? 'skill';

const AMBIENT_CHATTER: TemporaryDialogue[] = [
  {
    speaker: 'Yato',
    text: 'Check out the steel filing cabinets on the right — every drawer maps dynamically to my real GitHub & portfolio projects!',
    isCat: false,
    mood: 'smile',
  },
  {
    speaker: 'Minchu',
    text: '*mrrp~* Minchu stretches across the ceramic floor tiles and glances up at the pothos vine.',
    isCat: true,
    mood: 'sparkle',
  },
  {
    speaker: 'Yato',
    text: 'Tip: Hold Shift to sprint across the room, or press W / S to step in front of and behind the red armchair!',
    isCat: false,
    mood: 'wave',
  },
  {
    speaker: 'Minchu',
    text: 'Minchu flicks her little bobtail — she wonders if anyone clicked her for pets yet.',
    isCat: true,
    mood: 'sparkle',
  },
  {
    speaker: 'Yato',
    text: `Fun fact: try typing "view ${EXAMPLE_PROJECT_SLUG}" or "view skill ${EXAMPLE_SKILL_NAME}" inside the KOORUI terminal!`,
    isCat: false,
    mood: 'thinking',
  },
  {
    speaker: 'Yato',
    text: '*yawn...* Late-night TypeScript debugging vibes. Still awake though — click anything to explore!',
    isCat: false,
    mood: 'sleepy',
  },
];

const DIALOGUE_TTL_MS = 5500;

export function App() {
  const stageRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<PixelWorldEngine | null>(null);
  const clearTimerRef = useRef<number | null>(null);
  const chatterIdxRef = useRef(0);
  const pendingIntroRef = useRef<{ fast: boolean; reducedMotion: boolean } | null>(null);

  const [preloader, setPreloader] = useState<PreloadHandle | null>(null);
  const [bootPhase, setBootPhase] = useState<BootPhase>('loading');
  const [activeModal, setActiveModal] = useState<ModalType | null>(null);
  const [mountedModals, setMountedModals] = useState<Record<ModalType, boolean>>({
    terminal: false,
    projects: false,
    hobbies: false,
    about: false,
    certifications: false,
  });
  const [cabinetProjectId, setCabinetProjectId] = useState<string | null>(null);
  const [nearbyTarget, setNearbyTarget] = useState<{
    id: string;
    label: string;
    actionHint: string;
  } | null>(null);
  const [tempDialogue, setTempDialogue] = useState<TemporaryDialogue | null>(null);
  const [dialogueMinimized, setDialogueMinimized] = useState(false);

  const openModal = useCallback((modal: ModalType | null) => {
    if (modal) {
      setMountedModals((prev) => (prev[modal] ? prev : { ...prev, [modal]: true }));
    }
    setActiveModal(modal);
  }, []);

  // Block stray right-click/middle-click on the canvas and game chrome while
  // preserving native right-click copy/paste inside editable inputs & readable
  // text panels, and leaving mouse back/forward buttons (3/4) untouched.
  useEffect(() => {
    const blockContext = (e: MouseEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, textarea, [contenteditable], .crt-cli__output, .manila-paper')
      ) {
        return;
      }
      e.preventDefault();
    };
    const blockAux = (e: MouseEvent) => {
      if (e.button === 1 || e.button === 2) e.preventDefault();
    };
    window.addEventListener('contextmenu', blockContext, true);
    window.addEventListener('auxclick', blockAux, true);
    return () => {
      window.removeEventListener('contextmenu', blockContext, true);
      window.removeEventListener('auxclick', blockAux, true);
    };
  }, []);

  const clearTempDialogue = useCallback(() => {
    if (clearTimerRef.current !== null) {
      window.clearTimeout(clearTimerRef.current);
      clearTimerRef.current = null;
    }
    setTempDialogue(null);
  }, []);

  const showTempDialogue = useCallback(
    (speaker: string, text: string, isCat = false, mood: PortraitMood = 'wave') => {
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
      setTempDialogue({ speaker, text, isCat, mood });
      clearTimerRef.current = window.setTimeout(() => {
        clearTimerRef.current = null;
        setTempDialogue(null);
      }, DIALOGUE_TTL_MS);
    },
    []
  );

  const runEngineIntro = useCallback(
    (engine: PixelWorldEngine, opts: { fast: boolean; reducedMotion: boolean }) => {
      engine.playIntro({
        fast: opts.fast,
        reducedMotion: opts.reducedMotion,
        onComplete: () => setBootPhase('playing'),
      });
    },
    []
  );

  const handleBeginIntro = useCallback(
    (opts: { fast: boolean; reducedMotion: boolean }) => {
      setBootPhase('intro');
      const engine = engineRef.current;
      if (engine) {
        runEngineIntro(engine, opts);
      } else {
        pendingIntroRef.current = opts;
      }
    },
    [runEngineIntro]
  );

  const handleOverlayGone = useCallback(() => {
    // Safety net: if intro already snapped (fast/reduced), ensure playing state
    if (pendingIntroRef.current === null && engineRef.current === null) {
      setBootPhase('playing');
    }
  }, []);

  // Preload critical room assets in parallel with dynamically importing Three.js,
  // warm GPU shaders/textures behind the loading curtain, then play the intro.
  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let cancelled = false;
    const handle = startZonePreload(BEDROOM_ZONE);
    setPreloader(handle);

    handle.engineReady
      .then(({ PixelWorldEngine: EngineCtor }) => {
        if (cancelled) return;
        const engine = new EngineCtor(
          container,
          {
            onOpenModal: (modal) => {
              setCabinetProjectId(null);
              openModal(modal);
            },
            onDialogue: (speaker, text, isCat = false, mood = 'neutral') =>
              showTempDialogue(speaker, text, isCat, mood),
            onActiveTargetChange: (target) => setNearbyTarget(target),
            onPlayerWalkedAway: () => clearTempDialogue(),
          },
          BEDROOM_ZONE,
          { startInIntro: true }
        );
        engineRef.current = engine;

        if (pendingIntroRef.current) {
          const pending = pendingIntroRef.current;
          pendingIntroRef.current = null;
          runEngineIntro(engine, pending);
        }

        handle.assetsReady.then(() => {
          if (cancelled) return;
          engine.warmUpGpu();
          handle.markGpuWarmed();
        });
      })
      .catch((err) => {
        console.error('[App] Failed to load PixelWorldEngine:', err);
      });

    return () => {
      cancelled = true;
      handle.dispose();
      if (clearTimerRef.current !== null) {
        window.clearTimeout(clearTimerRef.current);
      }
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, [showTempDialogue, clearTempDialogue, openModal, runEngineIntro]);

  useEffect(() => {
    engineRef.current?.setPaused(activeModal !== null);
  }, [activeModal]);

  // Subtle ambient idle chatter every 26–38 seconds while roaming (starts only after intro completes)
  useEffect(() => {
    if (bootPhase !== 'playing' || activeModal !== null) return;
    let timerId: number | null = null;
    const scheduleNext = () => {
      const delayMs = 26000 + Math.floor(Math.random() * 12000);
      timerId = window.setTimeout(() => {
        const line = AMBIENT_CHATTER[chatterIdxRef.current % AMBIENT_CHATTER.length];
        chatterIdxRef.current += 1;
        if (clearTimerRef.current === null) {
          showTempDialogue(line.speaker, line.text, line.isCat, line.mood);
        }
        scheduleNext();
      }, delayMs);
    };
    scheduleNext();
    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
    };
  }, [bootPhase, activeModal, showTempDialogue]);

  const handleCloseModal = useCallback(() => {
    setActiveModal(null);
    setCabinetProjectId(null);
    clearTempDialogue();
  }, [clearTempDialogue]);

  const handleSelectNav = useCallback(
    (modal: ModalType | null) => {
      setCabinetProjectId(null);
      openModal(modal);
      if (modal === null) {
        clearTempDialogue();
      }
    },
    [clearTempDialogue, openModal]
  );

  const handleInteractNearby = useCallback(() => {
    if (!nearbyTarget) return;
    engineRef.current?.walkToInteractable(nearbyTarget.id);
  }, [nearbyTarget]);

  const handleStickChange = useCallback((x: number, y: number) => {
    engineRef.current?.setVirtualStick(x, y);
  }, []);

  const handleOpenProjectInCabinet = useCallback(
    (projectId: string) => {
      setCabinetProjectId(projectId);
      openModal('projects');
    },
    [openModal]
  );

  return (
    <ExternalLinkProvider>
      <div className={`app-shell app-shell--${bootPhase}`}>
        {preloader && (
          <LoadingScreen
            preloader={preloader}
            onBeginIntro={handleBeginIntro}
            onOverlayGone={handleOverlayGone}
          />
        )}

        <HudBar
          activeModal={activeModal}
          onSelectNav={handleSelectNav}
          zoneName={BEDROOM_ZONE.name}
        />

        <main className="world-stage" aria-label="Interactive HD-2D Room Diorama">
          <div ref={stageRef} className="world-stage__canvas-host" />
        </main>

        <div className="hud-bottom-dock">
          <TouchControls
            visible={bootPhase === 'playing' && activeModal === null}
            nearbyHint={nearbyTarget?.actionHint ?? null}
            onStickChange={handleStickChange}
            onInteract={() => engineRef.current?.triggerActiveInteract()}
          />

          <DialogueBox
            speaker={tempDialogue?.speaker ?? 'Yato'}
            text={tempDialogue?.text ?? DEFAULT_HELPER_TEXT}
            isCat={tempDialogue?.isCat ?? false}
            mood={tempDialogue?.mood ?? 'wave'}
            isTemporary={tempDialogue !== null}
            minimized={dialogueMinimized}
            onToggleMinimize={() => setDialogueMinimized((m) => !m)}
            onDismissTemp={clearTempDialogue}
            nearbyTarget={nearbyTarget}
            onInteractNearby={handleInteractNearby}
          />
        </div>

        <Suspense fallback={null}>
          {mountedModals.terminal && (
            <TerminalModal
              open={activeModal === 'terminal'}
              onClose={handleCloseModal}
              onOpenProjectInCabinet={handleOpenProjectInCabinet}
            />
          )}
          {mountedModals.projects && (
            <FilingCabinetModal
              open={activeModal === 'projects'}
              initialProjectId={cabinetProjectId}
              onClose={handleCloseModal}
            />
          )}
          {mountedModals.hobbies && (
            <BookshelfModal open={activeModal === 'hobbies'} onClose={handleCloseModal} />
          )}
          {mountedModals.about && (
            <AboutModal open={activeModal === 'about'} onClose={handleCloseModal} />
          )}
          {mountedModals.certifications && (
            <CertificationsModal
              open={activeModal === 'certifications'}
              onClose={handleCloseModal}
            />
          )}
        </Suspense>
      </div>
    </ExternalLinkProvider>
  );
}

export default App;
