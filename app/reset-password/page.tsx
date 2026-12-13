import { AuthPage } from "@/components/ui/auth";
import ResetForm from "./reset-form";

export default function Page() {
  return (
    <AuthPage description="Enter your email and we will send you a link to reset it." title="Reset your password">
      <ResetForm />
    </AuthPage>
  );
}
