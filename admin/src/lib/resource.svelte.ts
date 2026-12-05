// Reactive async data for components (replaces Angular's resource()). Call it
// during component init: `load` reruns whenever state it reads synchronously
// (before its first await) changes, and on reload(). Only the latest load may report.

export interface Resource<T> {
  readonly value: T | undefined;
  readonly error: unknown;
  readonly loading: boolean;
  /** Loads again, keeping the current value visible until the new one arrives. */
  reload(): void;
  /** Replaces the value locally (e.g. after a successful update), without a request. */
  set(value: T): void;
}

export function createResource<T>(load: () => Promise<T>): Resource<T> {
  let value = $state<T | undefined>(undefined);
  let error = $state<unknown>(undefined);
  let loading = $state(true);
  let reloads = $state(0);
  let latest = 0;

  $effect(() => {
    void reloads;
    const seq = ++latest;
    loading = true;
    error = undefined;
    load().then(
      (result) => {
        if (seq !== latest) return;
        value = result;
        loading = false;
      },
      (failure: unknown) => {
        if (seq !== latest) return;
        error = failure;
        loading = false;
      },
    );
  });

  return {
    get value() {
      return value;
    },
    get error() {
      return error;
    },
    get loading() {
      return loading;
    },
    reload() {
      reloads++;
    },
    set(next) {
      value = next;
    },
  };
}
