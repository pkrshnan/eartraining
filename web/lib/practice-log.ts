// Every practice attempt, shared by the pages that practise. Loads them once and saves new ones.

import { loadAttempts, saveAttempt } from "../api";
import { type Attempt, sessionAt } from "./review";
import { Store } from "./store";

export interface LogView {
  /** Null until they have loaded. */
  attempts: Attempt[] | null;
  problem: string | null;
}

export class PracticeLog {
  readonly store = new Store<LogView>({ attempts: null, problem: null });

  async load(): Promise<void> {
    try {
      this.store.set({ attempts: await loadAttempts(), problem: null });
    } catch {
      const problem = "Your progress couldn't be loaded. Check that the app is still running.";
      this.store.set({ problem });
    }
  }

  session(): number {
    return sessionAt(this.store.value.attempts ?? [], new Date());
  }

  add(attempt: Omit<Attempt, "at">): void {
    const full = { ...attempt, at: new Date().toISOString() };
    this.store.set({ attempts: [...(this.store.value.attempts ?? []), full] });
    saveAttempt(full).then(
      () => this.store.set({ problem: null }),
      () => this.store.set({ problem: "That answer wasn't saved. Is the app still running?" }),
    );
  }
}
