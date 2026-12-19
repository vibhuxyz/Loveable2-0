import { ArrowLeft, Lock } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/shared/components/ui/Button";
import { useCredentialsAuth, type CredentialsMode } from "../hooks/useCredentialsAuth";
import { passwordStepSchema, type PasswordStepForm } from "../schemas/authSchemas";

const PASSWORD_ID = "auth-password";

const COPY = {
  login: { title: "Welcome back", submit: "Sign in", switchPrompt: "New here?", switchAction: "Create an account" },
  register: { title: "Create your account", submit: "Create account", switchPrompt: "Already have an account?", switchAction: "Sign in" },
} as const satisfies Record<CredentialsMode, Record<string, string>>;

interface PasswordStepProps {
  readonly email: string;
  readonly mode: CredentialsMode;
  readonly onModeChange: (mode: CredentialsMode) => void;
  readonly onBack: () => void;
}

export function PasswordStep({ email, mode, onModeChange, onBack }: PasswordStepProps) {
  const auth = useCredentialsAuth(mode);
  const copy = COPY[mode];
  const { register, handleSubmit, formState: { errors } } = useForm<PasswordStepForm>({
    resolver: zodResolver(passwordStepSchema),
  });
  const onSubmit = handleSubmit(({ password }) => auth.mutate({ email, password }));

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col">
      <button type="button" onClick={onBack} className="mb-6 flex w-fit items-center gap-1.5 text-sm text-foreground-secondary hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden />
        {email}
      </button>
      <h1 id="auth-title" className="text-3xl font-semibold tracking-tight text-foreground">{copy.title}</h1>
      <p className="mt-2 text-sm text-foreground-secondary">
        {mode === "login" ? "Enter your password to sign in." : "Choose a password with at least 8 characters."}
      </p>

      <label htmlFor={PASSWORD_ID} className="sr-only">Password</label>
      <div className="mt-7 flex h-11 items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 focus-within:border-brand-from">
        <Lock className="size-4 text-muted" aria-hidden />
        <input
          id={PASSWORD_ID}
          type="password"
          autoFocus
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          placeholder="Password"
          {...register("password")}
          className="h-full flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
        />
      </div>
      {errors.password && <p className="mt-1.5 text-xs text-danger">{errors.password.message}</p>}
      {auth.error && <p role="alert" className="mt-1.5 text-xs text-danger">{auth.error.message}</p>}

      <Button type="submit" variant="brand" size="lg" disabled={auth.isPending} className="mt-3 h-11 rounded-xl">
        {auth.isPending ? "Please wait…" : copy.submit}
      </Button>

      <p className="mt-5 text-center text-sm text-foreground-secondary">
        {copy.switchPrompt}{" "}
        <button
          type="button"
          onClick={() => onModeChange(mode === "login" ? "register" : "login")}
          className="font-medium text-brand-from hover:underline"
        >
          {copy.switchAction}
        </button>
      </p>
    </form>
  );
}
