import { AuthButton, AuthLink, AuthPage } from "@/components/ui/auth";
import { GoogleIcon } from "@/components/ui/brand-icons";
import SignInForm from "./sign-in-form";

export default function Page() {
  return (
    <AuthPage title="Sign in to AquaGuard">
      <SignInForm />
      <AuthButton>
        <GoogleIcon />
        Sign in with Google
      </AuthButton>
      <AuthLink href="/">Back</AuthLink>
    </AuthPage>
  );
}
