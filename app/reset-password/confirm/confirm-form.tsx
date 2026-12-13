"use client";

import { useState } from "react";
import { AuthForm, AuthPassword, AuthSubmit } from "@/components/ui/auth";
import PasswordRequirements, { REQUIREMENTS } from "@/components/ui/password-requirements";

type Errors = { confirm?: string; old?: string; password?: string };

/** UI only: wire the submit to the endpoint that saves the new password. */
export default function ConfirmForm() {
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Errors>({});

  return (
    <AuthForm
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const old = String(data.get("old"));
        const confirm = String(data.get("confirm"));
        const missing = REQUIREMENTS.filter((requirement) => !requirement.test(password));
        setError({
          old: old === password ? "The new password must differ from the old one." : undefined,
          password: missing.length ? `Needs ${missing.map((requirement) => requirement.name).join(", ")}.` : undefined,
          confirm: password !== confirm ? "Passwords do not match." : undefined,
        });
      }}
    >
      <AuthPassword
        aria-label="Old password"
        autoComplete="current-password"
        error={error.old}
        name="old"
        placeholder="Old password"
        required
      />
      <AuthPassword
        aria-label="New password"
        autoComplete="new-password"
        error={error.password}
        name="password"
        onChange={(event) => setPassword(event.target.value)}
        placeholder="New password"
        required
        value={password}
      />
      <PasswordRequirements value={password} />
      <AuthPassword
        aria-label="Confirm password"
        autoComplete="new-password"
        error={error.confirm}
        name="confirm"
        placeholder="Confirm password"
        required
      />
      <AuthSubmit>Reset password</AuthSubmit>
    </AuthForm>
  );
}
