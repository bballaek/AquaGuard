import { useReducedMotion, useSpring } from "motion/react";
import { useEffect } from "react";

/** A little under critical damping: it passes the mark once and settles. */
export const spring = { stiffness: 500, damping: 30, mass: 0.8 };

/**
 * `target` as a motion value that follows on the spring, or at once for people
 * who asked for less motion.
 */
export function useSprung(target: number) {
  const still = useReducedMotion();
  const value = useSpring(target, spring);

  useEffect(() => {
    if (still) value.jump(target);
    else value.set(target);
  }, [target, value, still]);

  return value;
}
