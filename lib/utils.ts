/**
 * Joins class names. Primitives take `className` for placement only, so there
 * are no conflicting utilities to merge.
 */
export function cn(...classes: Array<string | false | null | undefined>) {
  return classes.filter(Boolean).join(" ");
}
