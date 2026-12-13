"use client";

import Link from "next/link";
import { type ComponentProps, type ReactNode, useState } from "react";
import Button from "@/components/ui/button";
import { control } from "@/components/ui/field";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import Logo from "@/components/ui/logo";
import { cn } from "@/lib/utils";

const field = `${control.replace("h-10", "h-11")} mb-1`;
const action =
  "interactive pressable inline-flex h-10 w-full items-center justify-center gap-2 rounded-10 text-ui font-medium";

/** A full-screen page for signing in, resetting a password and the like. */
export function AuthPage({
  children,
  description,
  title,
}: {
  children: ReactNode;
  description?: string;
  title: string;
}) {
  return (
    <main className="mx-auto flex min-h-dvh w-full items-center justify-center px-5 py-12">
      <div className="flex w-full max-w-90 flex-col items-center gap-2">
        <div className="mb-3 flex flex-col items-center gap-5 text-center">
          <Logo size="xl" />
          <div className="flex flex-col gap-1">
            <h1 className="text-2xl font-semibold text-ink-primary">{title}</h1>
            {description && <p className="text-ui text-ink-secondary">{description}</p>}
          </div>
        </div>
        {children}
      </div>
    </main>
  );
}

export function AuthForm(props: ComponentProps<"form">) {
  return <form {...props} className={cn("flex w-full flex-col gap-2", props.className)} />;
}

export function AuthInput({ error, ...props }: ComponentProps<"input"> & { error?: string }) {
  return (
    <div className="flex flex-col gap-1">
      <input aria-invalid={error ? true : undefined} className={field} {...props} />
      {error && <p className="text-caption text-danger">{error}</p>}
    </div>
  );
}

/** A password field with a button that shows it while typing. */
export function AuthPassword({ error, ...props }: Omit<ComponentProps<"input">, "type"> & { error?: string }) {
  const [shown, setShown] = useState(false);

  return (
    <div className="flex flex-col gap-1">
      <div className="relative">
        <input
          aria-invalid={error ? true : undefined}
          autoCapitalize="none"
          className={`${field} pr-11`}
          spellCheck={false}
          type={shown ? "text" : "password"}
          {...props}
        />
        <Button
          aria-label="Show password"
          aria-pressed={shown}
          className="absolute top-1.5 right-1.5"
          iconOnly
          onClick={() => setShown(!shown)}
          size="sm"
          variant="ghost"
        >
          {shown ? <EyeOffIcon /> : <EyeIcon />}
        </Button>
      </div>
      {error && <p className="text-caption text-danger">{error}</p>}
    </div>
  );
}

export function AuthSubmit({ children }: { children: ReactNode }) {
  return (
    <button className={cn(action, "bg-gray-1200 text-gray-100 hover:opacity-90")} type="submit">
      {children}
    </button>
  );
}

const secondary = cn(action, "bg-card text-card-foreground shadow-custom hover:bg-raised");

export function AuthButton({ children, ...props }: ComponentProps<"button">) {
  return (
    <button className={secondary} type="button" {...props}>
      {children}
    </button>
  );
}

export function AuthLink({ children, href }: { children: ReactNode; href: string }) {
  return (
    <Link className={secondary} href={href}>
      {children}
    </Link>
  );
}
