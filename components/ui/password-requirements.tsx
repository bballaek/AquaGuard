import { CheckIcon } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export const MIN_LENGTH = 8;

/** What a password must have. */
export const REQUIREMENTS = [
  { label: "8+ chars", name: `at least ${MIN_LENGTH} characters`, test: (value: string) => value.length >= MIN_LENGTH },
  { label: "A-Z", name: "an uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { label: "a-z", name: "a lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { label: "0-9", name: "a number", test: (value: string) => /\d/.test(value) },
  { label: "#?!", name: "a symbol", test: (value: string) => /[^A-Za-z0-9]/.test(value) },
] as const;

const STRENGTH = ["Too weak", "Weak", "Fair", "Good", "Strong"] as const;
const FILL = ["bg-subtle", "bg-tone-danger", "bg-tone-warning", "bg-tone-warning", "bg-tone-success"] as const;

/**
 * A strength meter and the list of what a password still needs.
 * Each requirement lights up as the value meets it.
 */
export default function PasswordRequirements({ value }: { value: string }) {
  const met = REQUIREMENTS.filter((requirement) => requirement.test(value)).length;
  // Five requirements, four steps on the meter: the first one is "has something".
  const level = value ? Math.min(Math.max(met - 1, 1), 4) : 0;

  return (
    <div className="mb-1 flex flex-col gap-2 px-1">
      <div aria-hidden="true" className="grid grid-cols-4 gap-1">
        {[1, 2, 3, 4].map((step) => (
          <span
            className={cn("interactive h-0.5 rounded-full", level >= step ? FILL[level] : "bg-subtle")}
            key={step}
          />
        ))}
      </div>
      <p aria-live="polite" className="sr-only">
        Password strength: {value ? STRENGTH[level] : "none"}
      </p>
      <ul aria-label="Password must contain" className="flex flex-wrap gap-x-3 gap-y-1">
        {REQUIREMENTS.map((requirement) => {
          const ok = requirement.test(value);
          return (
            <li
              className={cn(
                "interactive flex items-center gap-1 text-caption",
                ok ? "text-tone-success-ink" : "text-ink-secondary",
              )}
              key={requirement.label}
            >
              <span aria-hidden="true" className={cn("interactive flex", !ok && "opacity-30")}>
                <CheckIcon />
              </span>
              {requirement.label}
              <span className="sr-only">{ok ? ", met" : ", not met"}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
