/** Runs `create` inside an effect root, so rune-based stores can be specced outside a component. Returns its result and the cleanup. */
export function inEffectRoot<T>(create: () => T): { value: T; cleanup: () => void } {
  let value!: T;
  const cleanup = $effect.root(() => {
    value = create();
  });
  return { value, cleanup };
}
