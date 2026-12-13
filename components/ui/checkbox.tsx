import { cn } from "@/lib/utils";

export default function Checkbox({
  checked,
  className,
  disabled,
  label,
  onChange,
}: {
  checked: boolean;
  className?: string;
  disabled?: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label
      className={cn(
        "inline-flex cursor-pointer select-none items-center gap-2 text-ui has-disabled:cursor-not-allowed has-disabled:opacity-50",
        className,
      )}
    >
      <span className="relative inline-flex size-5 shrink-0">
        <input
          checked={checked}
          className="interactive peer size-5 appearance-none rounded-sm border border-transparent bg-card bg-origin-border shadow-custom checked:bg-accent checked:shadow-button-primary"
          disabled={disabled}
          onChange={(event) => onChange(event.target.checked)}
          type="checkbox"
        />
        <svg
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-auto size-3.5 text-white opacity-0 peer-checked:opacity-100"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2.5"
          viewBox="0 0 16 16"
        >
          <path d="m3 8.5 3.5 3.5L13 4.5" />
        </svg>
      </span>
      {label}
    </label>
  );
}
