"use client";

import { type ComponentProps, useId, useState } from "react";
import Button from "@/components/ui/button";
import Field, { control } from "@/components/ui/field";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";

/**
 * A password that can be shown while typing, such as a sign-in or a Wi-Fi key.
 * Pass `autoComplete="current-password"`, `"new-password"` or `"off"`.
 */
export default function PasswordInput({
  className,
  error,
  hint,
  label,
  ...props
}: Omit<ComponentProps<"input">, "id" | "size" | "type"> & {
  error?: string;
  hint?: string;
  label: string;
}) {
  const id = useId();
  const [shown, setShown] = useState(false);

  return (
    <Field className={className} error={error} hint={hint} id={id} label={label}>
      <div className="relative">
        <input
          aria-describedby={error || hint ? `${id}-message` : undefined}
          aria-invalid={error ? true : undefined}
          autoCapitalize="none"
          className={`${control} pr-11`}
          id={id}
          spellCheck={false}
          type={shown ? "text" : "password"}
          {...props}
        />
        <Button
          aria-controls={id}
          aria-label="Show password"
          aria-pressed={shown}
          className="absolute top-1 right-1"
          disabled={props.disabled}
          iconOnly
          onClick={() => setShown(!shown)}
          size="sm"
          variant="ghost"
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      </div>
    </Field>
  );
}
