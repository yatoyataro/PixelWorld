import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  dbGet,
  dbSet,
  DEFAULT_LOGIC_PROGRESS,
  type LogicProgress,
} from '../../storage/pixelDb';
import { playClickSfx, playDiscoverySfx } from '../../audio/pixelAudio';
import { achievementStore } from '../../achievements/achievementStore';

interface LogicGatesGameProps {
  controlsHost: HTMLElement | null;
  isTouch: boolean;
}

type GateType = 'AND' | 'OR' | 'NOT' | 'NAND' | 'NOR' | 'XOR' | 'XNOR';
type Bit = 0 | 1;
type LogicScreen = 'menu' | 'stages' | 'guide' | 'play';
type StageViewState = 'playing' | 'stageClear' | 'stageFailed';

interface InputNode {
  id: string;
  label: string;
  value: Bit;
  x: number;
  y: number;
}

interface GateNode {
  id: string;
  type: GateType;
  inputs: string[];
  x: number;
  y: number;
  output: Bit;
}

interface CircuitProblem {
  inputs: InputNode[];
  gates: GateNode[];
  outputGateId: string;
  answer: Bit;
  signature: string;
}

interface StageSpec {
  stage: number;
  tierName: string;
  problemCount: number;
  timeLimitSec: number;
  pool: GateType[];
  complexity: 1 | 2 | 3 | 4 | 5;
}

interface GateGuideEntry {
  type: GateType;
  formula: string;
  rule: string;
  rows: Array<[string, Bit]>;
}

const TOTAL_STAGES = 50;

const TIER_GROUPS = [
  { label: 'Tier 1 · Fundamentals (1–10)', start: 1, end: 10 },
  { label: 'Tier 2 · Universal & XOR (11–20)', start: 11, end: 20 },
  { label: 'Tier 3 · Multi-Layer Chains (21–30)', start: 21, end: 30 },
  { label: 'Tier 4 · Fan-Out Networks (31–40)', start: 31, end: 40 },
  { label: 'Tier 5 · Master Circuitry (41–50)', start: 41, end: 50 },
] as const;

const GATE_GUIDE: GateGuideEntry[] = [
  {
    type: 'NOT',
    formula: 'OUT = Ā',
    rule: 'Inverter: flips 0 → 1 and 1 → 0. Watch for the output bubble (○)!',
    rows: [
      ['0', 1],
      ['1', 0],
    ],
  },
  {
    type: 'AND',
    formula: 'OUT = A · B',
    rule: 'Outputs 1 ONLY when BOTH inputs are 1.',
    rows: [
      ['0, 0', 0],
      ['0, 1', 0],
      ['1, 0', 0],
      ['1, 1', 1],
    ],
  },
  {
    type: 'OR',
    formula: 'OUT = A + B',
    rule: 'Outputs 1 if AT LEAST ONE input is 1.',
    rows: [
      ['0, 0', 0],
      ['0, 1', 1],
      ['1, 0', 1],
      ['1, 1', 1],
    ],
  },
  {
    type: 'NAND',
    formula: 'OUT = (A · B)̄',
    rule: 'Opposite of AND: outputs 0 ONLY when BOTH inputs are 1.',
    rows: [
      ['0, 0', 1],
      ['0, 1', 1],
      ['1, 0', 1],
      ['1, 1', 0],
    ],
  },
  {
    type: 'NOR',
    formula: 'OUT = (A + B)̄',
    rule: 'Opposite of OR: outputs 1 ONLY when BOTH inputs are 0.',
    rows: [
      ['0, 0', 1],
      ['0, 1', 0],
      ['1, 0', 0],
      ['1, 1', 0],
    ],
  },
  {
    type: 'XOR',
    formula: 'OUT = A ⊕ B',
    rule: 'Exclusive OR: outputs 1 when the two inputs are DIFFERENT.',
    rows: [
      ['0, 0', 0],
      ['0, 1', 1],
      ['1, 0', 1],
      ['1, 1', 0],
    ],
  },
  {
    type: 'XNOR',
    formula: 'OUT = (A ⊕ B)̄',
    rule: 'Equivalence: outputs 1 when the two inputs are the SAME.',
    rows: [
      ['0, 0', 1],
      ['0, 1', 0],
      ['1, 0', 0],
      ['1, 1', 1],
    ],
  },
];

function evalGate(type: GateType, vals: Bit[]): Bit {
  const a = vals[0] ?? 0;
  const b = vals[1] ?? 0;
  switch (type) {
    case 'NOT':
      return a === 1 ? 0 : 1;
    case 'AND':
      return a === 1 && b === 1 ? 1 : 0;
    case 'OR':
      return a === 1 || b === 1 ? 1 : 0;
    case 'NAND':
      return a === 1 && b === 1 ? 0 : 1;
    case 'NOR':
      return a === 1 || b === 1 ? 0 : 1;
    case 'XOR':
      return a !== b ? 1 : 0;
    case 'XNOR':
      return a === b ? 1 : 0;
  }
}

function getStageSpec(stage: number): StageSpec {
  if (stage <= 10) {
    return {
      stage,
      tierName: 'Fundamentals',
      problemCount: 3,
      timeLimitSec: Math.max(18, 23 - Math.floor(stage / 2)),
      pool: stage <= 4 ? ['AND', 'OR', 'NOT'] : ['AND', 'OR', 'NOT', 'NAND'],
      complexity: 1,
    };
  }
  if (stage <= 20) {
    return {
      stage,
      tierName: 'Universal & XOR',
      problemCount: stage <= 15 ? 3 : 4,
      timeLimitSec: Math.max(16, 21 - Math.floor((stage - 10) / 2)),
      pool: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR'],
      complexity: 2,
    };
  }
  if (stage <= 30) {
    return {
      stage,
      tierName: 'Multi-Layer Chains',
      problemCount: 4,
      timeLimitSec: Math.max(15, 19 - Math.floor((stage - 20) / 3)),
      pool: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'],
      complexity: 3,
    };
  }
  if (stage <= 40) {
    return {
      stage,
      tierName: 'Fan-Out Networks',
      problemCount: stage <= 35 ? 4 : 5,
      timeLimitSec: Math.max(14, 18 - Math.floor((stage - 30) / 3)),
      pool: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'],
      complexity: 4,
    };
  }
  return {
    stage,
    tierName: 'Master Circuitry',
    problemCount: 5,
    timeLimitSec: Math.max(12, 16 - Math.floor((stage - 40) / 3)),
    pool: ['AND', 'OR', 'NOT', 'NAND', 'NOR', 'XOR', 'XNOR'],
    complexity: 5,
  };
}

function randBit(): Bit {
  return Math.random() < 0.5 ? 0 : 1;
}

function pickBinaryGate(pool: GateType[]): GateType {
  const bin = pool.filter((g) => g !== 'NOT');
  return bin[Math.floor(Math.random() * bin.length)] ?? 'AND';
}

function generateCircuit(spec: StageSpec): CircuitProblem {
  const values = new Map<string, Bit>();
  const inputs: InputNode[] = [];
  const gates: GateNode[] = [];

  const addInput = (id: string, label: string, y: number) => {
    const val = randBit();
    values.set(id, val);
    inputs.push({ id, label, value: val, x: 46, y });
  };

  const addGate = (id: string, type: GateType, inIds: string[], x: number, y: number) => {
    const inVals = inIds.map((nid) => values.get(nid) ?? 0);
    const out = evalGate(type, inVals);
    values.set(id, out);
    gates.push({ id, type, inputs: inIds, x, y, output: out });
  };

  if (spec.complexity === 1) {
    addInput('A', 'A', 68);
    addInput('B', 'B', 152);
    if (spec.stage <= 5 && Math.random() < 0.55) {
      addGate('G1', pickBinaryGate(spec.pool), ['A', 'B'], 260, 110);
    } else {
      const invertA = Math.random() < 0.5;
      addGate('G1', 'NOT', [invertA ? 'A' : 'B'], 170, invertA ? 68 : 152);
      addGate('G2', pickBinaryGate(spec.pool), invertA ? ['G1', 'B'] : ['A', 'G1'], 330, 110);
    }
  } else if (spec.complexity === 2) {
    addInput('A', 'A', 46);
    addInput('B', 'B', 110);
    addInput('C', 'C', 174);
    addGate('G1', pickBinaryGate(spec.pool), ['A', 'B'], 185, 74);
    const invertC = Math.random() < 0.55;
    if (invertC) {
      addGate('G2', 'NOT', ['C'], 185, 174);
      addGate('G3', pickBinaryGate(spec.pool), ['G1', 'G2'], 355, 118);
    } else {
      addGate('G2', pickBinaryGate(spec.pool), ['G1', 'C'], 355, 118);
    }
  } else if (spec.complexity === 3) {
    addInput('A', 'A', 36);
    addInput('B', 'B', 86);
    addInput('C', 'C', 136);
    addInput('D', 'D', 186);
    addGate('G1', pickBinaryGate(spec.pool), ['A', 'B'], 175, 61);
    addGate('G2', pickBinaryGate(spec.pool), ['C', 'D'], 175, 161);
    if (spec.stage >= 26 && Math.random() < 0.5) {
      addGate('G3', pickBinaryGate(spec.pool), ['G1', 'G2'], 315, 111);
      addGate('G4', 'NOT', ['G3'], 425, 111);
    } else {
      addGate('G3', pickBinaryGate(spec.pool), ['G1', 'G2'], 345, 111);
    }
  } else if (spec.complexity === 4) {
    addInput('A', 'A', 36);
    addInput('B', 'B', 86);
    addInput('C', 'C', 136);
    addInput('D', 'D', 186);
    const fanBC = Math.random() < 0.5;
    addGate('G1', pickBinaryGate(spec.pool), ['A', 'B'], 155, 58);
    addGate('G2', pickBinaryGate(spec.pool), fanBC ? ['B', 'C'] : ['C', 'D'], 155, 126);
    addGate('G3', 'NOT', ['D'], 155, 186);
    addGate('G4', pickBinaryGate(spec.pool), ['G1', 'G2'], 290, 86);
    addGate('G5', pickBinaryGate(spec.pool), ['G4', 'G3'], 410, 124);
  } else {
    addInput('A', 'A', 36);
    addInput('B', 'B', 86);
    addInput('C', 'C', 136);
    addInput('D', 'D', 186);
    addGate('G1', pickBinaryGate(spec.pool), ['A', 'B'], 140, 54);
    addGate('G2', pickBinaryGate(spec.pool), ['B', 'C'], 140, 114);
    addGate('G3', pickBinaryGate(spec.pool), ['C', 'D'], 140, 174);
    addGate('G4', pickBinaryGate(spec.pool), ['G1', 'G2'], 265, 78);
    addGate('G5', pickBinaryGate(spec.pool), ['G2', 'G3'], 265, 150);
    addGate('G6', pickBinaryGate(spec.pool), ['G4', 'G5'], 395, 114);
  }

  const last = gates[gates.length - 1];
  const sig = `${inputs.map((i) => i.value).join('')}|${gates.map((g) => `${g.type}:${g.inputs.join(',')}`).join(';')}`;
  return {
    inputs,
    gates,
    outputGateId: last.id,
    answer: last.output,
    signature: sig,
  };
}

function generateStageProblems(spec: StageSpec): CircuitProblem[] {
  const list: CircuitProblem[] = [];
  const seen = new Set<string>();
  let guard = 0;
  while (list.length < spec.problemCount && guard < 40) {
    guard++;
    const prob = generateCircuit(spec);
    if (!seen.has(prob.signature)) {
      seen.add(prob.signature);
      list.push(prob);
    }
  }
  return list;
}

function GateShapePaths({ type, fill, stroke }: { type: GateType; fill: string; stroke: string }) {
  const inverted = type === 'NOT' || type === 'NAND' || type === 'NOR' || type === 'XNOR';
  return (
    <>
      {type === 'NOT' ? (
        <polygon points="4,3 42,18 4,33" fill={fill} stroke={stroke} strokeWidth="2.2" />
      ) : type === 'AND' || type === 'NAND' ? (
        <path
          d="M 2,3 H 26 A 15,15 0 0 1 26,33 H 2 Z"
          fill={fill}
          stroke={stroke}
          strokeWidth="2.2"
        />
      ) : (
        <>
          {(type === 'XOR' || type === 'XNOR') && (
            <path d="M -3,3 Q 6,18 -3,33" fill="none" stroke={stroke} strokeWidth="2.2" />
          )}
          <path
            d="M 2,3 Q 11,18 2,33 H 21 Q 36,33 43,18 Q 36,3 21,3 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="2.2"
          />
        </>
      )}
      {inverted && (
        <circle cx="46" cy="18" r="4" fill="#0d1624" stroke={stroke} strokeWidth="2" />
      )}
      <text
        x={type === 'NOT' ? 16 : 21}
        y="22"
        textAnchor="middle"
        fill="#e6f2ff"
        fontSize="9"
        fontFamily="monospace"
        fontWeight="700"
      >
        {type}
      </text>
    </>
  );
}

function GateSymbol({ gate, revealed }: { gate: GateNode; revealed: boolean }) {
  const fill = revealed ? (gate.output === 1 ? '#113a36' : '#2d1c2e') : '#15253d';
  const stroke = revealed ? (gate.output === 1 ? '#52e3a4' : '#ff7b93') : '#73c6ff';

  return (
    <g transform={`translate(${gate.x - 26}, ${gate.y - 18})`}>
      <GateShapePaths type={gate.type} fill={fill} stroke={stroke} />
      {revealed && (
        <text
          x="26"
          y="-4"
          textAnchor="middle"
          fill={gate.output === 1 ? '#52e3a4' : '#ff8a9f'}
          fontSize="10"
          fontFamily="monospace"
          fontWeight="700"
        >
          ={gate.output}
        </text>
      )}
    </g>
  );
}

export function LogicGatesGame({ controlsHost, isTouch }: LogicGatesGameProps) {
  const [screen, setScreen] = useState<LogicScreen>('menu');
  const [progress, setProgress] = useState<LogicProgress>(DEFAULT_LOGIC_PROGRESS);
  const [stage, setStage] = useState(1);
  const [problems, setProblems] = useState<CircuitProblem[]>(() =>
    generateStageProblems(getStageSpec(1))
  );
  const [probIdx, setProbIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(() => getStageSpec(1).timeLimitSec);
  const [score, setScore] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [viewState, setViewState] = useState<StageViewState>('playing');
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    message: string;
  } | null>(null);

  const progressRef = useRef(DEFAULT_LOGIC_PROGRESS);
  progressRef.current = progress;
  const advanceTimerRef = useRef<number | null>(null);
  const allFastInStageRef = useRef(true);

  useEffect(() => {
    void dbGet('logic').then((saved) => {
      if (saved) {
        setProgress(saved);
        setStage(Math.min(TOTAL_STAGES, Math.max(1, saved.highestStage)));
      }
    });
    return () => {
      if (advanceTimerRef.current !== null) window.clearTimeout(advanceTimerRef.current);
    };
  }, []);

  const startStage = useCallback((targetStage: number) => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    const clamped = Math.max(1, Math.min(TOTAL_STAGES, targetStage));
    const spec = getStageSpec(clamped);
    setStage(clamped);
    setProblems(generateStageProblems(spec));
    setProbIdx(0);
    setTimeLeft(spec.timeLimitSec);
    setCorrectCount(0);
    setFeedback(null);
    setViewState('playing');
    setScreen('play');
    allFastInStageRef.current = true;
    playClickSfx();
  }, []);

  const goToMenu = useCallback(() => {
    if (advanceTimerRef.current !== null) {
      window.clearTimeout(advanceTimerRef.current);
      advanceTimerRef.current = null;
    }
    playClickSfx();
    setScreen('menu');
  }, []);

  const recordStageClear = useCallback((clearedStage: number, runScore: number) => {
    const cur = progressRef.current;
    const clearedSet = new Set(cur.clearedStages);
    clearedSet.add(clearedStage);
    const updated: LogicProgress = {
      highestStage: Math.max(cur.highestStage, Math.min(TOTAL_STAGES, clearedStage + 1)),
      bestScore: Math.max(cur.bestScore, runScore),
      clearedStages: Array.from(clearedSet).sort((a, b) => a - b),
    };
    setProgress(updated);
    void dbSet('logic', updated);

    if (clearedStage >= 50) {
      achievementStore.unlock('logic-master-50');
    }
    if (allFastInStageRef.current) {
      achievementStore.unlock('logic-speed-solve');
    }
    let allFirstTen = true;
    for (let s = 1; s <= 10; s++) {
      if (!clearedSet.has(s)) {
        allFirstTen = false;
        break;
      }
    }
    if (allFirstTen) {
      achievementStore.unlock('logic-first-tier');
    }
  }, []);

  const spec = getStageSpec(stage);
  const currentProblem = problems[probIdx];

  const handleAnswer = useCallback(
    (choice: Bit | null) => {
      if (screen !== 'play' || viewState !== 'playing' || feedback !== null || !currentProblem) {
        return;
      }
      const isCorrect = choice === currentProblem.answer;
      const elapsedForProblem = spec.timeLimitSec - timeLeft;
      if (!isCorrect || elapsedForProblem > 4.0) {
        allFastInStageRef.current = false;
      }
      const nextCorrect = correctCount + (isCorrect ? 1 : 0);
      const timeBonus = isCorrect ? Math.round(timeLeft * 10) : 0;
      const nextScore = score + (isCorrect ? 100 + timeBonus : 0);

      setCorrectCount(nextCorrect);
      setScore(nextScore);
      setFeedback({
        correct: isCorrect,
        message:
          choice === null
            ? `TIME UP! Output was ${currentProblem.answer}.`
            : isCorrect
              ? `CORRECT! (+${100 + timeBonus} pts)`
              : `WRONG — Output is ${currentProblem.answer}.`,
      });

      if (isCorrect) playClickSfx();

      advanceTimerRef.current = window.setTimeout(() => {
        advanceTimerRef.current = null;
        if (!isCorrect) {
          setViewState('stageFailed');
          return;
        }
        if (probIdx + 1 >= problems.length) {
          setViewState('stageClear');
          playDiscoverySfx();
          recordStageClear(stage, nextScore);
        } else {
          setProbIdx((i) => i + 1);
          setTimeLeft(spec.timeLimitSec);
          setFeedback(null);
        }
      }, 950);
    },
    [
      screen,
      viewState,
      feedback,
      currentProblem,
      correctCount,
      timeLeft,
      score,
      probIdx,
      problems.length,
      stage,
      spec.timeLimitSec,
      recordStageClear,
    ]
  );

  // Countdown timer runs ONLY while actively solving a circuit
  useEffect(() => {
    if (screen !== 'play' || viewState !== 'playing' || feedback !== null) return;
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        const next = Math.max(0, Number((prev - 0.1).toFixed(1)));
        if (next <= 0) {
          window.clearInterval(id);
          handleAnswer(null);
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(id);
  }, [screen, viewState, feedback, handleAnswer]);

  // Keyboard shortcuts: 0 or 1 to answer while playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (screen === 'play' && viewState === 'playing' && feedback === null) {
        if (e.key === '0') {
          e.preventDefault();
          e.stopPropagation();
          handleAnswer(0);
        } else if (e.key === '1') {
          e.preventDefault();
          e.stopPropagation();
          handleAnswer(1);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [screen, viewState, feedback, handleAnswer]);

  const getNodeOutPos = (id: string): { x: number; y: number; val: Bit } => {
    const inp = currentProblem.inputs.find((n) => n.id === id);
    if (inp) return { x: inp.x + 22, y: inp.y, val: inp.value };
    const gate = currentProblem.gates.find((g) => g.id === id);
    if (gate) {
      const inverted =
        gate.type === 'NOT' || gate.type === 'NAND' || gate.type === 'NOR' || gate.type === 'XNOR';
      return { x: gate.x + (inverted ? 24 : 18), y: gate.y, val: gate.output };
    }
    return { x: 0, y: 0, val: 0 };
  };

  const highestUnlocked = Math.min(TOTAL_STAGES, Math.max(1, progress.highestStage));
  const timerPct = Math.max(0, Math.min(100, (timeLeft / spec.timeLimitSec) * 100));
  const revealed = feedback !== null;

  // External bar outside CRT: answer buttons while playing, clean status hint on menu/stages/guide
  const externalBar =
    screen === 'play' ? (
      <div className="ext-ctrl ext-ctrl--logic">
        <button
          type="button"
          className="pixel-btn logic-ans-btn logic-ans-btn--0"
          disabled={viewState !== 'playing' || feedback !== null}
          onClick={() => handleAnswer(0)}
        >
          OUT = 0 (LOW)
        </button>
        <div
          className={`logic-feedback ${feedback ? (feedback.correct ? 'logic-feedback--ok' : 'logic-feedback--err') : ''}`}
        >
          {feedback
            ? feedback.message
            : isTouch
              ? 'Tap 0 or 1 to solve OUT = ?'
              : 'Press 0 or 1 (or click) to solve OUT = ?'}
        </div>
        <button
          type="button"
          className="pixel-btn logic-ans-btn logic-ans-btn--1"
          disabled={viewState !== 'playing' || feedback !== null}
          onClick={() => handleAnswer(1)}
        >
          OUT = 1 (HIGH)
        </button>
      </div>
    ) : (
      <div className="ext-ctrl ext-ctrl--hint">
        <span>
          {screen === 'menu' &&
            `Progress saved via IndexedDB · Highest Unlocked: Stage ${highestUnlocked}/${TOTAL_STAGES}`}
          {screen === 'stages' &&
            `Select any unlocked stage (1–${highestUnlocked}) · Every replay generates fresh randomized circuits`}
          {screen === 'guide' &&
            'Signal flows left → right · An output bubble (○) always inverts the gate output'}
        </span>
      </div>
    );

  return (
    <div className="logic-game">
      {/* ==================== MAIN MENU ==================== */}
      {screen === 'menu' && (
        <div className="logic-menu">
          <div className="logic-menu__hero">
            <span className="logic-menu__eyebrow">YATO-OS // DIGITAL CIRCUIT CHALLENGE</span>
            <h2 className="logic-menu__title">⚡ LOGIC GATES LAB</h2>
            <p className="logic-menu__sub">
              Trace binary signals across 50 progressively harder stages of randomized IEEE logic
              gate circuits before the timer expires.
            </p>
            <div className="logic-menu__stats">
              <span>
                UNLOCKED <strong>STAGE {highestUnlocked}/{TOTAL_STAGES}</strong>
              </span>
              <span>
                CLEARED <strong>{progress.clearedStages.length}/{TOTAL_STAGES}</strong>
              </span>
              <span>
                BEST SCORE <strong>{progress.bestScore}</strong>
              </span>
            </div>
          </div>

          <div className="logic-menu__actions">
            <button
              type="button"
              className="pixel-btn pixel-btn--accent logic-menu__btn"
              data-logic-action="play"
              onClick={() => startStage(highestUnlocked)}
            >
              ▶ PLAY (STAGE {highestUnlocked})
            </button>
            <button
              type="button"
              className="pixel-btn logic-menu__btn"
              data-logic-action="stages"
              onClick={() => {
                playClickSfx();
                setScreen('stages');
              }}
            >
              ▦ STAGES (1–50)
            </button>
            <button
              type="button"
              className="pixel-btn logic-menu__btn"
              data-logic-action="guide"
              onClick={() => {
                playClickSfx();
                setScreen('guide');
              }}
            >
              📖 LOGIC GATES GUIDE
            </button>
          </div>
        </div>
      )}

      {/* ==================== 2D STAGES GRID (NO HORIZONTAL SCROLLBAR!) ==================== */}
      {screen === 'stages' && (
        <div className="logic-subscreen">
          <div className="logic-subscreen__bar">
            <button type="button" className="pixel-btn" onClick={goToMenu}>
              ← Menu
            </button>
            <span className="logic-subscreen__title">
              SELECT STAGE ({progress.clearedStages.length}/{TOTAL_STAGES} CLEARED)
            </span>
          </div>

          <div className="logic-stages-scroll" role="region" aria-label="All 50 Logic Gates stages">
            {TIER_GROUPS.map((tier) => (
              <section key={tier.label} className="logic-tier-block">
                <h3 className="logic-tier-block__heading">{tier.label}</h3>
                <div className="logic-stage-grid">
                  {Array.from({ length: tier.end - tier.start + 1 }, (_, i) => {
                    const sNum = tier.start + i;
                    const unlocked = sNum <= highestUnlocked;
                    const cleared = progress.clearedStages.includes(sNum);
                    const isCurrentBest = sNum === highestUnlocked && !cleared;
                    return (
                      <button
                        key={sNum}
                        type="button"
                        disabled={!unlocked}
                        data-stage-num={sNum}
                        className={`logic-stage-tile ${cleared ? 'logic-stage-tile--cleared' : ''} ${isCurrentBest ? 'logic-stage-tile--next' : ''}`}
                        onClick={() => startStage(sNum)}
                        title={
                          unlocked
                            ? `Play Stage ${sNum}${cleared ? ' (Cleared)' : ''}`
                            : `Clear Stage ${sNum - 1} to unlock`
                        }
                      >
                        <span className="logic-stage-tile__num">{sNum}</span>
                        <span className="logic-stage-tile__mark">
                          {cleared ? '★' : unlocked ? '▶' : '🔒'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        </div>
      )}

      {/* ==================== FULL LOGIC GATES GUIDE ==================== */}
      {screen === 'guide' && (
        <div className="logic-subscreen">
          <div className="logic-subscreen__bar">
            <button type="button" className="pixel-btn" onClick={goToMenu}>
              ← Menu
            </button>
            <span className="logic-subscreen__title">FULL LOGIC GATES GUIDE</span>
            <button
              type="button"
              className="pixel-btn pixel-btn--accent"
              onClick={() => startStage(highestUnlocked)}
            >
              Play Stage {highestUnlocked} ▶
            </button>
          </div>

          <div className="logic-guide-scroll">
            <div className="logic-guide-tip">
              <strong>HOW TO SOLVE CIRCUITS:</strong> Inputs on the left start as <code>0</code>{' '}
              (LOW) or <code>1</code> (HIGH). Trace each wire left → right through every gate until
              you reach <code>?</code>. Any gate with a small circle bubble (<code>○</code>) at its
              tip flips its output (<code>NOT</code>, <code>NAND</code>, <code>NOR</code>,{' '}
              <code>XNOR</code>).
            </div>

            <div className="logic-guide-grid">
              {GATE_GUIDE.map((entry) => (
                <article key={entry.type} className="logic-guide-card">
                  <div className="logic-guide-card__head">
                    <svg
                      viewBox="-6 -2 62 40"
                      className="logic-guide-card__svg"
                      aria-hidden="true"
                    >
                      <GateShapePaths type={entry.type} fill="#15253d" stroke="#73c6ff" />
                    </svg>
                    <div>
                      <h4 className="logic-guide-card__name">{entry.type} GATE</h4>
                      <span className="logic-guide-card__formula">{entry.formula}</span>
                    </div>
                  </div>
                  <p className="logic-guide-card__rule">{entry.rule}</p>
                  <table className="logic-truth-table" aria-label={`${entry.type} truth table`}>
                    <thead>
                      <tr>
                        <th>{entry.type === 'NOT' ? 'IN' : 'A, B'}</th>
                        <th>OUT</th>
                      </tr>
                    </thead>
                    <tbody>
                      {entry.rows.map(([inp, out]) => (
                        <tr key={inp}>
                          <td>{inp}</td>
                          <td className={out === 1 ? 'truth-hi' : 'truth-lo'}>{out}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </article>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CLEAN PLAY SCREEN (ZERO SCROLLBARS!) ==================== */}
      {screen === 'play' && (
        <>
          <div className="mini-hud">
            <button
              type="button"
              className="logic-hud-menu-btn"
              onClick={goToMenu}
              title="Back to Logic Gates Main Menu"
            >
              ≡ MENU
            </button>
            <span className="mini-hud__stat">
              STAGE <strong>{stage}/{TOTAL_STAGES}</strong> ({spec.tierName})
            </span>
            <span className="mini-hud__stat">
              CIRCUIT <strong>{probIdx + 1}/{problems.length}</strong>
            </span>
            <span className="mini-hud__stat">
              TIME{' '}
              <strong className={timeLeft <= 4 ? 'logic-time-low' : ''}>
                {timeLeft.toFixed(1)}s
              </strong>
            </span>
          </div>

          <div className="logic-timer-track" aria-hidden="true">
            <div
              className={`logic-timer-fill ${timeLeft <= 4 ? 'logic-timer-fill--low' : ''}`}
              style={{ width: `${timerPct}%` }}
            />
          </div>

          <div className="logic-board">
            {currentProblem && (
              <svg
                viewBox="0 0 520 222"
                className="logic-svg"
                role="img"
                aria-label={`Stage ${stage} logic gate circuit diagram`}
              >
                <defs>
                  <pattern id="pcb-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                    <path
                      d="M 20 0 L 0 0 0 20"
                      fill="none"
                      stroke="rgba(115,198,255,0.08)"
                      strokeWidth="1"
                    />
                  </pattern>
                </defs>
                <rect width="520" height="222" fill="#09121f" />
                <rect width="520" height="222" fill="url(#pcb-grid)" />

                {currentProblem.gates.map((gate) =>
                  gate.inputs.map((srcId, iIdx) => {
                    const src = getNodeOutPos(srcId);
                    const targetX = gate.x - 24;
                    const targetY =
                      gate.inputs.length === 1 ? gate.y : gate.y + (iIdx === 0 ? -9 : 9);
                    const midX = Math.round((src.x + targetX) * 0.5);
                    const wireColor = revealed
                      ? src.val === 1
                        ? '#52e3a4'
                        : '#ff7b93'
                      : '#4d7ca8';
                    return (
                      <path
                        key={`${gate.id}-${srcId}-${iIdx}`}
                        d={`M ${src.x},${src.y} H ${midX} V ${targetY} H ${targetX}`}
                        fill="none"
                        stroke={wireColor}
                        strokeWidth="2.2"
                      />
                    );
                  })
                )}

                {(() => {
                  const out = getNodeOutPos(currentProblem.outputGateId);
                  const wireColor = revealed
                    ? currentProblem.answer === 1
                      ? '#52e3a4'
                      : '#ff7b93'
                    : '#ffd36b';
                  return (
                    <>
                      <path
                        d={`M ${out.x},${out.y} H 462`}
                        fill="none"
                        stroke={wireColor}
                        strokeWidth="2.6"
                      />
                      <rect
                        x="462"
                        y={out.y - 16}
                        width="48"
                        height="32"
                        rx="3"
                        fill="#122238"
                        stroke={wireColor}
                        strokeWidth="2.2"
                      />
                      <text
                        x="486"
                        y={out.y + 5}
                        textAnchor="middle"
                        fill={wireColor}
                        fontSize="14"
                        fontFamily="monospace"
                        fontWeight="700"
                      >
                        {revealed ? currentProblem.answer : '?'}
                      </text>
                    </>
                  );
                })()}

                {currentProblem.inputs.map((inp) => (
                  <g key={inp.id}>
                    <rect
                      x={inp.x - 32}
                      y={inp.y - 13}
                      width="54"
                      height="26"
                      rx="3"
                      fill={inp.value === 1 ? '#113a36' : '#1b2638'}
                      stroke={inp.value === 1 ? '#52e3a4' : '#6c84a3'}
                      strokeWidth="2"
                    />
                    <text
                      x={inp.x - 5}
                      y={inp.y + 4}
                      textAnchor="middle"
                      fill={inp.value === 1 ? '#8ff5c8' : '#d2dff0'}
                      fontSize="12"
                      fontFamily="monospace"
                      fontWeight="700"
                    >
                      {inp.label}={inp.value}
                    </text>
                  </g>
                ))}

                {currentProblem.gates.map((gate) => (
                  <GateSymbol key={gate.id} gate={gate} revealed={revealed} />
                ))}
              </svg>
            )}

            {viewState !== 'playing' && (
              <div className="mini-overlay">
                <div className="mini-overlay__card">
                  <h3 className="mini-overlay__title">
                    {viewState === 'stageClear'
                      ? `STAGE ${stage} CLEARED!`
                      : `STAGE ${stage} FAILED`}
                  </h3>
                  <p className="mini-overlay__desc">
                    {viewState === 'stageClear'
                      ? `Solved all ${problems.length} randomized circuits! Total Score: ${score}`
                      : `Solved ${correctCount}/${problems.length} circuits. Retry for fresh randomized problems!`}
                  </p>
                  <div className="logic-overlay-actions">
                    <button type="button" className="pixel-btn" onClick={goToMenu}>
                      Menu
                    </button>
                    <button
                      type="button"
                      className="pixel-btn"
                      onClick={() => startStage(stage)}
                    >
                      Retry ↻
                    </button>
                    {viewState === 'stageClear' && stage < TOTAL_STAGES && (
                      <button
                        type="button"
                        className="pixel-btn pixel-btn--accent"
                        onClick={() => startStage(stage + 1)}
                      >
                        Stage {stage + 1} ▶
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {controlsHost ? createPortal(externalBar, controlsHost) : externalBar}
    </div>
  );
}
