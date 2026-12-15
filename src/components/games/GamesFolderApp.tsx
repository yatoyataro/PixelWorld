import { useEffect, useState } from 'react';
import {
  dbGet,
  DEFAULT_LOGIC_PROGRESS,
  DEFAULT_RUNNER_PROGRESS,
  DEFAULT_SNAKE_PROGRESS,
  type LogicProgress,
  type RunnerProgress,
  type SnakeProgress,
} from '../../storage/pixelDb';
import { playClickSfx } from '../../audio/pixelAudio';
import { MinchuSnakeGame } from './MinchuSnakeGame';
import { MinchuRunGame } from './MinchuRunGame';
import { LogicGatesGame } from './LogicGatesGame';

type ActiveGameId = null | 'snake' | 'runner' | 'logic';

interface GamesFolderAppProps {
  controlsHost: HTMLElement | null;
  onActiveGameChange?: (active: boolean) => void;
}

export function GamesFolderApp({ controlsHost, onActiveGameChange }: GamesFolderAppProps) {
  const [activeGame, setActiveGame] = useState<ActiveGameId>(null);
  const [isTouch, setIsTouch] = useState(false);
  const [snakeProg, setSnakeProg] = useState<SnakeProgress>(DEFAULT_SNAKE_PROGRESS);
  const [runnerProg, setRunnerProg] = useState<RunnerProgress>(DEFAULT_RUNNER_PROGRESS);
  const [logicProg, setLogicProg] = useState<LogicProgress>(DEFAULT_LOGIC_PROGRESS);

  useEffect(() => {
    const mqCoarse = window.matchMedia('(pointer: coarse)');
    const mqNoHover = window.matchMedia('(hover: none)');
    const sync = () =>
      setIsTouch(mqCoarse.matches || (mqNoHover.matches && navigator.maxTouchPoints > 0));
    sync();
    mqCoarse.addEventListener('change', sync);
    mqNoHover.addEventListener('change', sync);
    return () => {
      mqCoarse.removeEventListener('change', sync);
      mqNoHover.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    onActiveGameChange?.(activeGame !== null);
    return () => onActiveGameChange?.(false);
  }, [activeGame, onActiveGameChange]);

  // Refresh saved IndexedDB stats whenever returning to the Games folder menu
  useEffect(() => {
    if (activeGame !== null) return;
    void Promise.all([dbGet('snake'), dbGet('runner'), dbGet('logic')]).then(
      ([sn, ru, lo]) => {
        if (sn) setSnakeProg(sn);
        if (ru) setRunnerProg(ru);
        if (lo) setLogicProg(lo);
      }
    );
  }, [activeGame]);

  if (activeGame !== null) {
    const titles: Record<Exclude<ActiveGameId, null>, string> = {
      snake: 'MINCHU SNAKE',
      runner: 'MINCHU RUN · ENDLESS',
      logic: 'LOGIC GATES LAB',
    };

    return (
      <div className="games-host">
        <div className="games-host__bar">
          <button
            type="button"
            className="pixel-btn games-host__back"
            onClick={() => {
              playClickSfx();
              setActiveGame(null);
            }}
          >
            ← Games
          </button>
          <span className="games-host__title">{titles[activeGame]}</span>
        </div>
        <div className="games-host__body">
          {activeGame === 'snake' && (
            <MinchuSnakeGame controlsHost={controlsHost} isTouch={isTouch} />
          )}
          {activeGame === 'runner' && (
            <MinchuRunGame controlsHost={controlsHost} isTouch={isTouch} />
          )}
          {activeGame === 'logic' && (
            <LogicGatesGame controlsHost={controlsHost} isTouch={isTouch} />
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="games-folder">
      <div className="games-folder__intro">
        <span className="games-folder__path">C:\YATO-OS\GAMES\</span>
        <span className="games-folder__saved">Auto-saved locally via IndexedDB</span>
      </div>

      <div className="games-folder__grid">
        <div className="game-card">
          <div className="game-card__icon" aria-hidden="true">🐍</div>
          <div className="game-card__body">
            <h3 className="game-card__title">Minchu Snake</h3>
            <p className="game-card__desc">
              Seamless 32×32 pixel serpent! Reach length 35 (≥5-cell clearance), sweep 20% ×2 waves
              for Double-Feast combos, grab Catnip/Ghost Yarn, and hunt the 0.01% Golden Minchu.
            </p>
            <div className="game-card__stats">
              <span>Best: <strong>{snakeProg.bestScore}</strong></span>
              <span>Max Len: <strong>{snakeProg.bestLength}/35</strong></span>
              <span>Wins: <strong>{snakeProg.wins}</strong></span>
            </div>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn--accent"
            data-launch-game="snake"
            onClick={() => {
              playClickSfx();
              setActiveGame('snake');
            }}
          >
            Play ▶
          </button>
        </div>

        <div className="game-card">
          <div className="game-card__icon" aria-hidden="true">🐾</div>
          <div className="game-card__body">
            <h3 className="game-card__title">Minchu Run (Endless)</h3>
            <p className="game-card__desc">
              Pixel Yato riding Minchu across 9 endless worlds! Dodge terrain or blast hopping,
              flying &amp; armored foes + Mini-Boss Sentinels with Star-Bolts, and rescue Princess Heaven past 1,013 pts.
            </p>
            <div className="game-card__stats">
              <span>Best: <strong>{runnerProg.bestScore}</strong></span>
              <span>Worlds: <strong>{runnerProg.maxBiome}/9</strong></span>
              {(runnerProg.bestKills ?? 0) > 0 && (
                <span>Best KOs: <strong>{runnerProg.bestKills}</strong></span>
              )}
            </div>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn--accent"
            data-launch-game="runner"
            onClick={() => {
              playClickSfx();
              setActiveGame('runner');
            }}
          >
            Play ▶
          </button>
        </div>

        <div className="game-card">
          <div className="game-card__icon" aria-hidden="true">⚡</div>
          <div className="game-card__body">
            <h3 className="game-card__title">Logic Gates Lab</h3>
            <p className="game-card__desc">
              50 progressively harder stages of randomized IEEE logic gate circuits under a live
              countdown timer.
            </p>
            <div className="game-card__stats">
              <span>Unlocked: <strong>Stage {logicProg.highestStage}/50</strong></span>
              <span>Cleared: <strong>{logicProg.clearedStages.length}</strong></span>
              <span>Best: <strong>{logicProg.bestScore}</strong></span>
            </div>
          </div>
          <button
            type="button"
            className="pixel-btn pixel-btn--accent"
            data-launch-game="logic"
            onClick={() => {
              playClickSfx();
              setActiveGame('logic');
            }}
          >
            Play ▶
          </button>
        </div>
      </div>
    </div>
  );
}
