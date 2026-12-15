import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import type { ModalType } from './data/zones';
import type { PortraitMood } from './world/playerAtlas';
import type { PixelWorldEngine } from './world/PixelWorldEngine';
import type { DayPhaseLabel } from './world/timeOfDay';
import type { PcView } from './components/PcDesktop';
import { startZonePreload, type PreloadHandle } from './world/assetPreloader';
import { PROJECTS } from './data/projects';
import { PROFILE } from './data/profile';
import { BEDROOM_ZONE } from './world/zones/bedroomZone';
import { drawRandomStickers, type PixelStickerDef } from './data/stickers';
import { pixelAudio } from './audio/pixelAudio';
import { achievementStore } from './achievements/achievementStore';
import { dbGet, dbSet } from './storage/pixelDb';
import { ExternalLinkProvider } from './components/ExternalLinkProvider';
import { HudBar } from './components/HudBar';
import {
  DEFAULT_HELPER_TEXT,
  TOUCH_HELPER_TEXT,
  DialogueBox,
} from './components/DialogueBox';
import { TouchControls } from './components/TouchControls';
import { LoadingScreen } from './components/LoadingScreen';
import { StickerInventory } from './components/StickerInventory';
import { PolicyNoticeBanner } from './components/PolicyNoticeBanner';
import { AchievementToast } from './components/AchievementToast';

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
const AchievementsModal = lazy(() =>
  import('./components/AchievementsModal').then((m) => ({ default: m.AchievementsModal }))
);

interface TemporaryDialogue {
  speaker: string;
  text: string;
  isCat: boolean;
  mood: PortraitMood;
}

type BootPhase = 'loading' | 'intro' | 'playing';

// Example slugs in ambient chatter derive from the data modules so they can't drift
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
    text: 'Tip: Hold Shift to sprint, press Space to hop, or walk into the yarn ball to kick it around with Minchu!',
    isCat: false,
    mood: 'wave',
  },
  {
    speaker: 'Minchu',
    text: 'Minchu flicks her little bobtail — she wonders if anyone clicked her for pets or refilled her bowl on the right.',
    isCat: true,
    mood: 'sparkle',
  },
  {
    speaker: 'Yato',
    text: `Fun fact: open the KOORUI workstation to play 3 mini-games or type "view ${EXAMPLE_PROJECT_SLUG}" & "view skill ${EXAMPLE_SKILL_NAME}" in CLI!`,
    isCat: false,
    mood: 'thinking',
  },
  {
    speaker: 'Yato',
    text: '*yawn...* Try clicking around the room — curtains, fan, outlet stickers, and more have hidden reactions!',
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
  const deepLinkAppliedRef = useRef(false);
  const stickersGrantedRef = useRef(false);

  const [preloader, setPreloader] = useState<PreloadHandle | null>(null);
  const [bootPhase, setBootPhase] = useState<BootPhase>('loading');
  const [webglError, setWebglError] = useState(false);
  const [activeModal, setActiveModal] = useState<ModalType | null>(null);
  const [terminalInitialView, setTerminalInitialView] = useState<PcView>('desktop');
  const [bookshelfInitialTab, setBookshelfInitialTab] = useState<'manhwa' | 'games' | null>(null);
  const [mountedModals, setMountedModals] = useState<Record<ModalType, boolean>>({
    terminal: false,
    projects: false,
    hobbies: false,
    about: false,
    certifications: false,
    achievements: false,
  });
  const [cabinetProjectId, setCabinetProjectId] = useState<string | null>(null);
  const [nearbyTarget, setNearbyTarget] = useState<{
    id: string;
    label: string;
    actionHint: string;
  } | null>(null);
  const [tempDialogue, setTempDialogue] = useState<TemporaryDialogue | null>(null);
  const [dialogueMinimized, setDialogueMinimized] = useState(false);
  const dialogueMinimizedRef = useRef(false);
  dialogueMinimizedRef.current = dialogueMinimized;
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  // Room delight state: time-of-day, audio mute toggle, acquired achievements, session stickers, policy notice
  const [timePhase, setTimePhase] = useState<DayPhaseLabel>('Day');
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [achievementCount, setAchievementCount] = useState(0);
  const [sessionStickers, setSessionStickers] = useState<PixelStickerDef[]>([]);
  const [selectedStickerIdx, setSelectedStickerIdx] = useState<number | null>(null);
  const [showPolicyNotice, setShowPolicyNotice] = useState(false);

  useEffect(() => {
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    const mqNoHover = window.matchMedia('(hover: none)');
    const update = () =>
      setIsTouchViewport(mqCoarse.matches || (mqNoHover.matches && navigator.maxTouchPoints > 0));
    update();
    mqCoarse.addEventListener('change', update);
    mqNoHover.addEventListener('change', update);
    return () => {
      mqCoarse.removeEventListener('change', update);
      mqNoHover.removeEventListener('change', update);
    };
  }, []);

  // Check IndexedDB for first-visit policy notice & hydrate persistent achievements
  useEffect(() => {
    void dbGet('policyAck').then((ack) => {
      if (!ack) setShowPolicyNotice(true);
    });
    void achievementStore.init().then(() => {
      setAchievementCount(achievementStore.getUnlockedCount());
    });
    return achievementStore.subscribe(() => {
      setAchievementCount(achievementStore.getUnlockedCount());
    });
  }, []);

  const openModal = useCallback((modal: ModalType | null) => {
    if (modal) {
      setMountedModals((prev) => (prev[modal] ? prev : { ...prev, [modal]: true }));
    }
    setActiveModal(modal);
  }, []);

  // Sync currently selected wall sticker with the 3D engine
  useEffect(() => {
    const active =
      selectedStickerIdx !== null ? (sessionStickers[selectedStickerIdx] ?? null) : null;
    engineRef.current?.setActiveSticker(active);
  }, [sessionStickers, selectedStickerIdx]);

  // URL Deep-Linking (?open=projects&id=cachedeck | ?open=hobbies&tab=games | ?open=terminal | ?open=games | ?open=policies | ?open=about | ?open=certifications)
  useEffect(() => {
    if (bootPhase !== 'playing' || deepLinkAppliedRef.current) return;
    deepLinkAppliedRef.current = true;
    const params = new URLSearchParams(window.location.search);
    const openParam = params.get('open')?.toLowerCase();
    if (!openParam) return;

    if (openParam === 'projects' || openParam === 'cabinet') {
      const id = params.get('id');
      setCabinetProjectId(id);
      openModal('projects');
    } else if (openParam === 'hobbies' || openParam === 'bookshelf') {
      const tab = params.get('tab')?.toLowerCase();
      setBookshelfInitialTab(tab === 'games' ? 'games' : tab === 'manhwa' ? 'manhwa' : null);
      openModal('hobbies');
    } else if (openParam === 'terminal' || openParam === 'pc') {
      setTerminalInitialView('terminal');
      openModal('terminal');
    } else if (openParam === 'games') {
      setTerminalInitialView('games');
      openModal('terminal');
    } else if (openParam === 'policies') {
      setTerminalInitialView('policies');
      openModal('terminal');
    } else if (openParam === 'about') {
      openModal('about');
    } else if (openParam === 'certifications' || openParam === 'certs') {
      openModal('certifications');
    } else if (openParam === 'achievements' || openParam === 'trophies') {
      openModal('achievements');
    }
  }, [bootPhase, openModal]);

  // Block stray right-click/middle-click on canvas & game chrome while preserving copy/paste inside text areas
  useEffect(() => {
    const blockContext = (e: MouseEvent) => {
      if (
        e.target instanceof HTMLElement &&
        e.target.closest('input, textarea, [contenteditable], .crt-cli__output, .manila-paper, .pc-doc__body')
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

  const handleWallOutletClick = useCallback(() => {
    if (stickersGrantedRef.current) {
      showTempDialogue(
        'Yato',
        'You already grabbed your 4 random stickers for this session! Start a fresh visit next time for a new set.',
        false,
        'smile'
      );
      return;
    }
    stickersGrantedRef.current = true;
    const drawn = drawRandomStickers(4);
    setSessionStickers(drawn);
    setSelectedStickerIdx(0);
    pixelAudio.playSuccess();
    showTempDialogue(
      'Yato',
      `Sweet! Found 4 random stickers (${drawn.map((s) => s.name).join(', ')})! Pick one and click the left or right wall to stick it.`,
      false,
      'sparkle'
    );
  }, [showTempDialogue]);

  const handleStickerPlaced = useCallback(
    (stickerId: string) => {
      setSessionStickers((prev) => {
        const idx = prev.findIndex((s) => s.id === stickerId);
        if (idx === -1) return prev;
        const next = [...prev.slice(0, idx), ...prev.slice(idx + 1)];
        setSelectedStickerIdx(next.length > 0 ? 0 : null);
        if (next.length === 0) {
          achievementStore.unlock('interior-designer');
        }
        return next;
      });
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
    if (pendingIntroRef.current === null && engineRef.current === null) {
      setBootPhase('playing');
    }
  }, []);

  useEffect(() => {
    const container = stageRef.current;
    if (!container) return;

    let cancelled = false;
    const handle = startZonePreload(BEDROOM_ZONE);
    setPreloader(handle);

    handle.engineReady
      .then(({ PixelWorldEngine: EngineCtor }) => {
        if (cancelled) return;
        let engine: PixelWorldEngine;
        try {
          engine = new EngineCtor(
            container,
            {
              onOpenModal: (modal) => {
                setCabinetProjectId(null);
                if (modal === 'terminal') setTerminalInitialView('desktop');
                if (modal === 'hobbies') setBookshelfInitialTab(null);
                openModal(modal);
              },
              onDialogue: (speaker, text, isCat = false, mood = 'neutral') =>
                showTempDialogue(speaker, text, isCat, mood),
              onActiveTargetChange: (target) => setNearbyTarget(target),
              onPlayerWalkedAway: () => clearTempDialogue(),
              onTimePhaseChange: (phase) => setTimePhase(phase),
              onWallOutletClick: () => handleWallOutletClick(),
              onStickerPlaced: (stickerId) => handleStickerPlaced(stickerId),
            },
            BEDROOM_ZONE,
            { startInIntro: true }
          );
        } catch (err) {
          console.error('[App] WebGL unavailable — activating 2D fallback mode:', err);
          setWebglError(true);
          setBootPhase('playing');
          handle.markGpuWarmed();
          document.getElementById('boot-splash')?.remove();
          document.getElementById('boot-splash-css')?.remove();
          return;
        }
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
        setWebglError(true);
        setBootPhase('playing');
        document.getElementById('boot-splash')?.remove();
        document.getElementById('boot-splash-css')?.remove();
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
  }, [
    showTempDialogue,
    clearTempDialogue,
    openModal,
    runEngineIntro,
    handleWallOutletClick,
    handleStickerPlaced,
  ]);

  useEffect(() => {
    engineRef.current?.setPaused(activeModal !== null);
  }, [activeModal]);

  // Subtle ambient idle chatter every 26–38 seconds while roaming
  useEffect(() => {
    if (bootPhase !== 'playing' || activeModal !== null) return;
    let timerId: number | null = null;
    const scheduleNext = () => {
      const delayMs = 26000 + Math.floor(Math.random() * 12000);
      timerId = window.setTimeout(() => {
        const line = AMBIENT_CHATTER[chatterIdxRef.current % AMBIENT_CHATTER.length];
        chatterIdxRef.current += 1;
        if (clearTimerRef.current === null && !dialogueMinimizedRef.current) {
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
    setTerminalInitialView('desktop');
    setBookshelfInitialTab(null);
    clearTempDialogue();
  }, [clearTempDialogue]);

  const handleSelectNav = useCallback(
    (modal: ModalType | null) => {
      setCabinetProjectId(null);
      if (modal === 'terminal') setTerminalInitialView('desktop');
      if (modal === 'hobbies') setBookshelfInitialTab(null);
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

  const handleCycleTime = useCallback(() => {
    const next = engineRef.current?.cycleTimeOfDay();
    if (next) setTimePhase(next);
    pixelAudio.playClick();
  }, []);

  const handleToggleSound = useCallback(() => {
    const next = pixelAudio.toggle();
    setSoundEnabled(next);
  }, []);

  const handleDismissPolicy = useCallback(() => {
    setShowPolicyNotice(false);
    void dbSet('policyAck', { acknowledgedAt: Date.now() });
  }, []);

  const handleReadPolicies = useCallback(() => {
    setShowPolicyNotice(false);
    void dbSet('policyAck', { acknowledgedAt: Date.now() });
    setTerminalInitialView('policies');
    openModal('terminal');
  }, [openModal]);

  return (
    <ExternalLinkProvider>
      <div className={`app-shell app-shell--${bootPhase}`}>
        {preloader && !webglError && (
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
          timePhase={timePhase}
          onCycleTime={handleCycleTime}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          achievementCount={achievementCount}
          onOpenAchievements={() => openModal('achievements')}
        />

        <AchievementToast />

        <main className="world-stage" aria-label="Interactive HD-2D Room Diorama">
          <div ref={stageRef} className="world-stage__canvas-host" />
          {webglError && (
            <div className="pw-fallback-screen" role="region" aria-label="2D Portfolio Launcher">
              <div className="pw-fallback-card">
                <h1 className="pw-fallback-card__title">PIXELWORLD // 2D MODE</h1>
                <p className="pw-fallback-card__text">
                  WebGL 3D rendering is unavailable in this browser. Every portfolio section is
                  still ready to explore right here:
                </p>
                <div className="pw-fallback-card__actions">
                  <button
                    type="button"
                    className="pixel-btn pixel-btn--accent"
                    onClick={() => openModal('terminal')}
                  >
                    Open Terminal
                  </button>
                  <button type="button" className="pixel-btn" onClick={() => openModal('projects')}>
                    Projects ({PROJECTS.length})
                  </button>
                  <button type="button" className="pixel-btn" onClick={() => openModal('hobbies')}>
                    Bookshelf
                  </button>
                  <button
                    type="button"
                    className="pixel-btn"
                    onClick={() => openModal('certifications')}
                  >
                    Certs
                  </button>
                  <button type="button" className="pixel-btn" onClick={() => openModal('about')}>
                    About / CV
                  </button>
                </div>
              </div>
            </div>
          )}

          {bootPhase === 'playing' && activeModal === null && (
            <StickerInventory
              stickers={sessionStickers}
              selectedIndex={selectedStickerIdx}
              onSelect={setSelectedStickerIdx}
            />
          )}
        </main>

        <PolicyNoticeBanner
          visible={bootPhase === 'playing' && activeModal === null && showPolicyNotice}
          onReadPolicies={handleReadPolicies}
          onDismiss={handleDismissPolicy}
        />

        <div className="hud-bottom-dock">
          <TouchControls
            visible={bootPhase === 'playing' && activeModal === null}
            nearbyHint={nearbyTarget?.actionHint ?? null}
            onStickChange={handleStickChange}
            onInteract={() => engineRef.current?.triggerActiveInteract()}
          />

          <DialogueBox
            speaker={tempDialogue?.speaker ?? 'Yato'}
            text={tempDialogue?.text ?? (isTouchViewport ? TOUCH_HELPER_TEXT : DEFAULT_HELPER_TEXT)}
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
              initialView={terminalInitialView}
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
            <BookshelfModal
              open={activeModal === 'hobbies'}
              initialTab={bookshelfInitialTab}
              onClose={handleCloseModal}
            />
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
          {mountedModals.achievements && (
            <AchievementsModal
              open={activeModal === 'achievements'}
              onClose={handleCloseModal}
            />
          )}
        </Suspense>
      </div>
    </ExternalLinkProvider>
  );
}

export default App;
