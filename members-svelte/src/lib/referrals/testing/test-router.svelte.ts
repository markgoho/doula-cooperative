/** A stand-in for SvelteKit's router in specs: the current path, with history. */
export interface TestRouter {
  readonly pathname: string;
  navigate(href: string): void;
  back(): void;
}

export function createTestRouter(initial: string): TestRouter {
  let history = $state([initial]);
  return {
    get pathname() {
      return history.at(-1) ?? initial;
    },
    navigate(href) {
      history = [...history, href];
    },
    back() {
      if (history.length > 1) history = history.slice(0, -1);
    },
  };
}
