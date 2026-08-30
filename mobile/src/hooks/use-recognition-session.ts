import { useEffect, useRef, useState } from 'react';

import { GATE_SPEEDS, type GateSpeed } from '@/vision/letter-gate';
import type { Recognizer } from '@/vision/recognizer';
import { IDLE_SESSION_STATE, RecognitionSession } from '@/vision/session';
import type { SessionState, Utterance } from '@/vision/session';

/**
 * Binds a recognition session to React state.
 *
 * The session is plain TypeScript with no React in it, which is what lets the
 * whole hands-free loop be tested headlessly. This hook is the only place the
 * two meet.
 */
export function useRecognitionSession(
  recognizer: Recognizer | null,
  onUtterance?: (utterance: Utterance) => void,
  /**
   * Reading speed, from Settings.
   *
   * Passed as a name rather than an object so a caller does not have to memoise
   * it: a new object identity on every render would tear down the session, and
   * with it the camera, sixty times a second.
   */
  speed?: GateSpeed,
) {
  const [session, setSession] = useState<RecognitionSession | null>(null);
  const [state, setState] = useState<SessionState>(IDLE_SESSION_STATE);

  // Held in a ref so a caller does not have to memoise the callback to avoid
  // tearing the session down and restarting the camera on every render.
  const utteranceRef = useRef(onUtterance);
  utteranceRef.current = onUtterance;

  useEffect(() => {
    if (recognizer === null) {
      setSession(null);
      setState(IDLE_SESSION_STATE);
      return;
    }

    const next = new RecognitionSession(
      recognizer,
      {},
      speed === undefined ? {} : GATE_SPEEDS[speed],
    );
    setSession(next);
    const unsubscribe = next.subscribe(setState);
    const unsubscribeUtterance = next.onUtterance((u) => utteranceRef.current?.(u));
    void next.start();

    return () => {
      unsubscribe();
      unsubscribeUtterance();
      // Stopping releases the camera and clears the gate's timing state, which
      // would otherwise swallow the first letter of the next session.
      void next.stop();
    };
  }, [recognizer, speed]);

  return { session, state };
}
