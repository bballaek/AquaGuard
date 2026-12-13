import { type ComponentProps, useId } from "react";
import Field, { control } from "@/components/ui/field";

export default function Input({
  className,
  error,
  hint,
  label,
  ...props
}: Omit<ComponentProps<"input">, "id" | "size"> & {
  error?: string;
  hint?: string;
  label: string;
}) {
  const id = useId();

  return (
    <Field className={className} error={error} hint={hint} id={id} label={label}>
      <input
        aria-describedby={error || hint ? `${id}-message` : undefined}
        aria-invalid={error ? true : undefined}
        className={control}
        id={id}
        {...props}
      />
    </Field>
  );
}
