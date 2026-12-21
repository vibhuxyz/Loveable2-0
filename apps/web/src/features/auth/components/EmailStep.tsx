import { useState } from "react";
import { ArrowRight, Mail } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { BrandName } from "@/shared/components/brand";
import { Button } from "@/shared/components/ui/Button";
import { emailStepSchema, type EmailStepForm } from "../schemas/authSchemas";
import { SocialButtons } from "./SocialButtons";

const TERMS_ID = "auth-terms";
const EMAIL_ID = "auth-email";

export function EmailStep({ defaultEmail, onContinue }: { defaultEmail: string; onContinue: (email: string) => void }) {
  const [hasAgreed, setHasAgreed] = useState(false);
  const [showTermsHint, setShowTermsHint] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm<EmailStepForm>({
    resolver: zodResolver(emailStepSchema),
    defaultValues: { email: defaultEmail },
  });

  const onSubmit = handleSubmit(({ email }) => {
    if (!hasAgreed) return setShowTermsHint(true);
    onContinue(email.trim().toLowerCase());
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col">
      <h1 id="auth-title" className="text-center text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
        Welcome to <BrandName className="whitespace-nowrap" />
      </h1>
      <p className="mt-2 text-center text-sm text-foreground-secondary">Sign in or create an account to continue.</p>

      <label htmlFor={TERMS_ID} className="mt-7 flex cursor-pointer items-center justify-center gap-2.5 text-[13px] leading-5 text-foreground-secondary">
        <input
          id={TERMS_ID}
          type="checkbox"
          checked={hasAgreed}
          onChange={(event) => {
            setHasAgreed(event.target.checked);
            setShowTermsHint(false);
          }}
          className="size-4 shrink-0 cursor-pointer accent-brand-via scheme-dark"
        />
        <span>
          I agree to the <span className="whitespace-nowrap text-foreground underline decoration-muted underline-offset-4">Terms &amp; Conditions</span> and{" "}
          <span className="whitespace-nowrap text-foreground underline decoration-muted underline-offset-4">Privacy Policy</span>
        </span>
      </label>
      {showTermsHint && <p role="alert" className="mt-2 text-xs text-danger">Please agree to the terms to continue.</p>}

      <div className="mt-5">
        <SocialButtons canProceed={hasAgreed} onBlocked={() => setShowTermsHint(true)} />
      </div>

      <div className="my-5 flex items-center gap-3 text-xs text-foreground-secondary">
        <span className="h-px flex-1 bg-border" />
        or continue with email
        <span className="h-px flex-1 bg-border" />
      </div>

      <label htmlFor={EMAIL_ID} className="sr-only">Email</label>
      <div className="flex h-12 items-center gap-2.5 rounded-xl border border-border bg-surface px-3.5 focus-within:border-brand-from focus-within:ring-3 focus-within:ring-brand-from/15">
        <Mail className="size-4 text-muted" aria-hidden />
        <input
          id={EMAIL_ID}
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          {...register("email")}
          className="h-full min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-foreground-secondary/80 sm:text-sm"
        />
      </div>
      {errors.email && <p className="mt-1.5 text-xs text-danger">{errors.email.message}</p>}

      <Button type="submit" variant="brand" size="lg" className="mt-3 h-12 rounded-xl">
        Continue <ArrowRight className="size-4" aria-hidden />
      </Button>
    </form>
  );
}
