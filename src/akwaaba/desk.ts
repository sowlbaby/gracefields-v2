/** Seconds without a touch before the desk clears. */
export const DESK_IDLE = 45;
/** Seconds the thank you stays before the next person. */
export const DESK_THANKS = 6;

/**
 * The desk's clock (check 12). It clears 45 seconds after the last touch, and 6 seconds after a send. While
 * the thank you shows, a touch does not hold the screen, so the next person always starts empty.
 */
export function deskClock(clear: () => void, t: { set: typeof setTimeout; cancel: typeof clearTimeout } = { set: setTimeout, cancel: clearTimeout }) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let thanking = false;
  const arm = (seconds: number) => {
    t.cancel(timer);
    timer = t.set(() => { thanking = false; clear(); }, seconds * 1000);
  };
  return {
    start: () => { thanking = false; arm(DESK_IDLE); },
    touch: () => { if (!thanking) arm(DESK_IDLE); },
    sent: () => { thanking = true; arm(DESK_THANKS); },
    stop: () => t.cancel(timer),
  };
}
