import { AuthForm } from "../login/AuthForm";
import { Logo } from "@/components/Logo";

export default function SignupPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-8 text-center">
        <Logo />
      </div>
      <AuthForm mode="signup" />
    </main>
  );
}
