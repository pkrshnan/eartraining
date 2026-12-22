// A value that parts of the page can watch. Sound changes it about 90 times a second, so watchers
// are told at most once per screen refresh.

import { useEffect, useReducer } from "preact/hooks";

export class Store<T extends object> {
  private readonly watchers = new Set<() => void>();
  private frame = 0;

  constructor(public value: T) {}

  set(change: Partial<T>): void {
    this.value = { ...this.value, ...change };
    if (this.frame === 0) {
      this.frame = requestAnimationFrame(() => {
        this.frame = 0;
        for (const watcher of this.watchers) {
          watcher();
        }
      });
    }
  }

  watch(watcher: () => void): () => void {
    this.watchers.add(watcher);
    return () => this.watchers.delete(watcher);
  }
}

export function useStore<T extends object>(store: Store<T>): T {
  const [, redraw] = useReducer((count: number, _: null) => count + 1, 0);
  useEffect(() => store.watch(() => redraw(null)), [store]);
  return store.value;
}
