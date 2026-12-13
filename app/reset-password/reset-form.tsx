"use client";

import { useState } from "react";
import { AuthButton, AuthForm, AuthInput, AuthLink, AuthSubmit } from "@/components/ui/auth";

/** UI only: wire `onSubmit` to the endpoint that emails the reset link. */
export default function ResetForm() {
  const [sent, setSent] = useState(false);

  if (sent) {
    return (
      <>
        <p className="mb-2 text-center text-ui text-ink-secondary" role="status">
          If an account exists for that address, a reset link is on its way.
        </p>
        <AuthButton onClick={() => setSent(false)}>Use another email</AuthButton>
        <AuthLink href="/sign-in">Back to sign in</AuthLink>
      </>
    );
  }

  return (
    <>
      <AuthForm
        onSubmit={(event) => {
          event.preventDefault();
          setSent(true);
        }}
      >
        <AuthInput aria-label="Email address" autoComplete="email" name="email" placeholder="you@example.com" required type="email" />
        <AuthSubmit>Send reset link</AuthSubmit>
      </AuthForm>
      <AuthLink href="/sign-in">Back</AuthLink>
    </>
  );
}
