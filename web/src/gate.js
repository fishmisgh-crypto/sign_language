export const CONFIDENCE_HIGH = 0.70;
export const CONFIDENCE_LOW = 0.45;
export const STABILITY_WINDOWS = 3;

export const REARM_MS = 1500;

export const STATE = {
  LOADING: 'loading',
  IDLE: 'idle',
  NO_HANDS: 'no-hands',
  RECOGNIZING: 'recognizing',
  HIGH: 'high',
  LOW: 'low',

  UNRECOGNIZED: 'unrecognized',
  ERROR: 'error',
};

export function createGate(labels, opts = {}) {
  const high = opts.high ?? CONFIDENCE_HIGH;
  const low = opts.low ?? CONFIDENCE_LOW;
  const need = opts.stability ?? STABILITY_WINDOWS;
  const rearm = opts.rearmMs ?? REARM_MS;

  let recent = [];
  let lastAnnounced = null;
  let lastConfidentAt = -Infinity;

  return {

    clear() {
      recent = [];
      lastAnnounced = null;
    },

    push(probs, now) {
      let best = 0;
      for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
      const label = labels[best];
      const p = probs[best];

      recent.push({ label, p });
      if (recent.length > need) recent.shift();

      const stable =
        recent.length === need && recent.every((r) => r.label === label && r.p >= high);

      if (stable) {
        lastConfidentAt = now;
        const fresh = lastAnnounced !== label;
        if (fresh) lastAnnounced = label;
        return { state: STATE.HIGH, label, p, fresh };
      }

      if (p >= low) {

        return { state: STATE.LOW, label, p, fresh: false };
      }

      if (now - lastConfidentAt > rearm) lastAnnounced = null;
      return { state: STATE.RECOGNIZING, label: null, p, fresh: false };
    },
  };
}
