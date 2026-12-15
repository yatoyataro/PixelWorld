import { ACHIEVEMENT_MAP, HIDDEN_TOY_IDS, type AchievementDef } from '../data/achievements';
import {
  dbGet,
  dbSet,
  DEFAULT_ACHIEVEMENTS,
  type AchievementRecord,
} from '../storage/pixelDb';
import { pixelAudio } from '../audio/pixelAudio';

type Listener = () => void;

class AchievementStore {
  private state: AchievementRecord = {
    ...DEFAULT_ACHIEVEMENTS,
    unlocked: {},
    seenHiddenToys: [],
    curtainPhasesSeen: [],
    cliThemesSeen: [],
  };
  private toastQueue: AchievementDef[] = [];
  private listeners = new Set<Listener>();
  private hydrated = false;

  async init(): Promise<void> {
    if (this.hydrated) return;
    this.hydrated = true;
    const saved = await dbGet('achievements');
    if (saved) {
      this.state = {
        ...DEFAULT_ACHIEVEMENTS,
        ...saved,
        unlocked: { ...(saved.unlocked ?? {}) },
        seenHiddenToys: [...(saved.seenHiddenToys ?? [])],
        curtainPhasesSeen: [...(saved.curtainPhasesSeen ?? [])],
        cliThemesSeen: [...(saved.cliThemesSeen ?? [])],
      };
      this.emit();
    }
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  private persist() {
    void dbSet('achievements', this.state);
  }

  getUnlockedMap(): Record<string, number> {
    return this.state.unlocked;
  }

  getUnlockedCount(): number {
    return Object.keys(this.state.unlocked).length;
  }

  isUnlocked(id: string): boolean {
    return Boolean(this.state.unlocked[id]);
  }

  peekToast(): AchievementDef | null {
    return this.toastQueue[0] ?? null;
  }

  shiftToast(): void {
    if (this.toastQueue.length === 0) return;
    this.toastQueue.shift();
    this.emit();
  }

  unlock(id: string): boolean {
    const def = ACHIEVEMENT_MAP.get(id);
    if (!def || this.state.unlocked[id]) return false;

    this.state = {
      ...this.state,
      unlocked: { ...this.state.unlocked, [id]: Date.now() },
    };
    this.toastQueue.push(def);
    pixelAudio.playAchievement();
    this.persist();
    this.emit();
    return true;
  }

  recordHiddenToy(toyId: string): void {
    if (!this.state.seenHiddenToys.includes(toyId)) {
      this.state = {
        ...this.state,
        seenHiddenToys: [...this.state.seenHiddenToys, toyId],
      };
      this.persist();
    }
    const foundAll = HIDDEN_TOY_IDS.every((id) => this.state.seenHiddenToys.includes(id));
    if (foundAll) {
      this.unlock('the-curious-mind');
    }
  }

  recordMinchuPet(): void {
    this.state = { ...this.state, petCount: this.state.petCount + 1 };
    this.persist();
    if (this.state.petCount >= 5 && this.state.bowlRefilled) {
      this.unlock('minchu-whisperer');
    }
  }

  recordBowlRefill(): void {
    if (!this.state.bowlRefilled) {
      this.state = { ...this.state, bowlRefilled: true };
      this.persist();
    }
    if (this.state.petCount >= 5 && this.state.bowlRefilled) {
      this.unlock('minchu-whisperer');
    }
  }

  recordYarnKick(): void {
    this.state = { ...this.state, yarnKicks: this.state.yarnKicks + 1 };
    this.persist();
    if (this.state.yarnKicks >= 10) {
      this.unlock('yarn-striker');
    }
  }

  recordCurtainPhase(phase: string): void {
    if (!this.state.curtainPhasesSeen.includes(phase)) {
      this.state = {
        ...this.state,
        curtainPhasesSeen: [...this.state.curtainPhasesSeen, phase],
      };
      this.persist();
    }
    if (['Dawn', 'Day', 'Dusk', 'Night'].every((p) => this.state.curtainPhasesSeen.includes(p))) {
      this.unlock('chronomancer');
    }
  }

  recordCliNeofetch(): void {
    if (!this.state.cliNeofetchDone) {
      this.state = { ...this.state, cliNeofetchDone: true };
      this.persist();
    }
    this.checkRetroPurist();
  }

  recordCliTheme(theme: string): void {
    if (!this.state.cliThemesSeen.includes(theme)) {
      this.state = {
        ...this.state,
        cliThemesSeen: [...this.state.cliThemesSeen, theme],
      };
      this.persist();
    }
    this.checkRetroPurist();
  }

  private checkRetroPurist(): void {
    if (
      this.state.cliNeofetchDone &&
      ['mint', 'amber', 'cyan'].every((t) => this.state.cliThemesSeen.includes(t))
    ) {
      this.unlock('retro-purist');
    }
  }
}

export const achievementStore = new AchievementStore();
