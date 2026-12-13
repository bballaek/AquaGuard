import { cn } from "@/lib/utils";

/** Five rows per glyph. "#" is a lit pixel. */
const glyphs: Record<string, readonly string[]> = {
  "0": ["###", "#.#", "#.#", "#.#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "2": ["###", "..#", "###", "#..", "###"],
  "3": ["###", "..#", "###", "..#", "###"],
  "4": ["#.#", "#.#", "###", "..#", "..#"],
  "5": ["###", "#..", "###", "..#", "###"],
  "6": ["###", "#..", "###", "#.#", "###"],
  "7": ["###", "..#", "..#", "..#", "..#"],
  "8": ["###", "#.#", "###", "#.#", "###"],
  "9": ["###", "#.#", "###", "..#", "###"],
  ".": [".", ".", ".", ".", "#"],
  ",": [".", ".", ".", "#", "#"],
  ":": [".", "#", ".", "#", "."],
  "-": ["...", "...", "###", "...", "..."],
};

const PIXEL = 11;
const PITCH = 17;

const sizes = {
  sm: "h-8",
  md: "h-12",
  lg: "h-20",
};

/** A number drawn on a dot matrix. Characters without a glyph are skipped. */
export default function PixelNumber({
  className,
  highlightLast = true,
  label,
  size = "md",
  value,
}: {
  className?: string;
  /** Colours the last digit with the accent. */
  highlightLast?: boolean;
  /** Caption under the number, e.g. "°C · Lab". */
  label?: string;
  size?: keyof typeof sizes;
  value: string;
}) {
  const characters = [...value].filter((character) => character in glyphs);
  const lastDigit = characters.findLastIndex((c) => c >= "0" && c <= "9");

  // One unlit column separates neighbouring glyphs.
  const columns: Array<{ accent: boolean; lit: boolean[] }> = [];
  characters.forEach((character, index) => {
    if (index > 0) {
      columns.push({ accent: false, lit: [false, false, false, false, false] });
    }
    const rows = glyphs[character];
    for (let x = 0; x < rows[0].length; x++) {
      columns.push({
        accent: highlightLast && index === lastDigit,
        lit: rows.map((row) => row[x] === "#"),
      });
    }
  });

  const width = Math.max(columns.length * PITCH - (PITCH - PIXEL), 0);
  const height = 4 * PITCH + PIXEL;

  return (
    <figure className={cn("flex min-w-0 flex-col items-start gap-3", className)}>
      <svg
        aria-label={value}
        className={cn("w-auto max-w-full", sizes[size])}
        preserveAspectRatio="xMinYMid meet"
        role="img"
        viewBox={`0 0 ${width} ${height}`}
      >
        {columns.map((column, x) =>
          column.lit.map((lit, y) => (
            <rect
              className={
                lit
                  ? column.accent
                    ? "fill-primary"
                    : "fill-ink-primary"
                  : "fill-gray-400"
              }
              height={PIXEL}
              key={`${x}-${y}`}
              width={PIXEL}
              x={x * PITCH}
              y={y * PITCH}
            />
          )),
        )}
      </svg>
      {label && <figcaption className="font-mono text-ui text-ink-secondary">{label}</figcaption>}
    </figure>
  );
}
