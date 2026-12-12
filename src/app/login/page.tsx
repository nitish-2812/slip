import { AuthForm } from "./AuthForm";
import { Logo } from "@/components/Logo";
import { DEMO } from "@/lib/seed";

export default function LoginPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
      <div className="mb-8 text-center">
        <Logo />
      </div>
      <AuthForm mode="login" demo={{ email: DEMO.email, password: DEMO.password }} />
    </main>
  );
}
