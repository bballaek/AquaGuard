"use client";

import Link from "next/link";
import { AuthForm, AuthInput, AuthPassword, AuthSubmit } from "@/components/ui/auth";

/** UI only: wire `onSubmit` to the endpoint that signs the user in. */
export default function SignInForm() {
  return (
    <AuthForm onSubmit={(event) => event.preventDefault()}>
      <AuthInput aria-label="Email address" autoComplete="email" name="email" placeholder="you@example.com" required type="email" />
      <AuthPassword aria-label="Password" autoComplete="current-password" name="password" placeholder="Password" required />
      <AuthSubmit>Sign in</AuthSubmit>
      <Link className="interactive mx-auto text-ui text-ink-secondary hover:text-ink-primary" href="/reset-password">
        Forgot password?
      </Link>
    </AuthForm>
  );
}
