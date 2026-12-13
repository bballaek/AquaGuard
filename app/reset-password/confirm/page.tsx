import { AuthLink, AuthPage } from "@/components/ui/auth";
import ConfirmForm from "./confirm-form";

export default function Page() {
  return (
    <AuthPage description="Enter your old password, then choose a new one." title="Set a new password">
      <ConfirmForm />
      <AuthLink href="/sign-in">Back to sign in</AuthLink>
    </AuthPage>
  );
}
