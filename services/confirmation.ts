export type Confirmation = { message: string; resolve: (accepted: boolean) => void };
let current: Confirmation | null = null;
const listeners = new Set<() => void>();
export const getConfirmation = () => current;
export const subscribeConfirmation = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export function confirmInPage(message: string): Promise<boolean> {
  // Ignore duplicate clicks while the first confirmation is open.
  if (current) return Promise.resolve(false);
  return new Promise(resolve => {
    current = { message, resolve };
    listeners.forEach(listener => listener());
  });
}
export function settleConfirmation(accepted: boolean) {
  const previous = current;
  current = null;
  listeners.forEach(listener => listener());
  previous?.resolve(accepted);
}
