"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2 } from "lucide-react";
import { useState } from "react";
import { signIn, signUp, type AuthState } from "@/app/actions/auth";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { useI18n } from "@/lib/i18n/client";
import { exitFast, motionTokens, springs } from "@/lib/motion-tokens";
import { useFormAction } from "@/lib/use-form-action";

type Mode = "connexion" | "inscription";

export function AuthForm({ next, initialError }: { next: string; initialError?: string }) {
  const { t } = useI18n();
  const [mode, setMode] = useState<Mode>("connexion");
  const [signInState, signInProps, signingIn] = useFormAction<AuthState>(signIn, { error: initialError });
  const [signUpState, signUpProps, signingUp] = useFormAction<AuthState>(signUp, {});

  const isSignUp = mode === "inscription";
  const state = isSignUp ? signUpState : signInState;
  const pending = isSignUp ? signingUp : signingIn;

  return (
    <div className="space-y-6">
      <Segmented
        id="auth-mode"
        value={mode}
        onChange={setMode}
        className="w-full"
        options={[
          { value: "connexion", label: t.auth.login },
          { value: "inscription", label: t.auth.signup },
        ]}
      />

      <form {...(isSignUp ? signUpProps : signInProps)} className="space-y-4">
        <input type="hidden" name="next" value={next} />
        <AnimatePresence initial={false}>
          {isSignUp && (
            <motion.div
              initial={{ opacity: 0, y: -motionTokens.distance.sm }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, transition: exitFast }}
              transition={springs.snappy}
            >
              <div className="space-y-2 pb-1">
                <Label htmlFor="full_name">{t.auth.firstName}</Label>
                <Input id="full_name" name="full_name" autoComplete="given-name" placeholder="Camille" />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <div className="space-y-2">
          <Label htmlFor="email">{t.auth.email}</Label>
          <Input id="email" name="email" type="email" required autoComplete="email" placeholder={t.auth.emailPlaceholder} />
        </div>
        <div className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <Label htmlFor="password">{t.auth.password}</Label>
            {!isSignUp && (
              <Link href="/mot-de-passe-oublie" className="text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline">
                {t.auth.forgot.link}
              </Link>
            )}
          </div>
          <Input
            id="password"
            name="password"
            type="password"
            required
            minLength={isSignUp ? 8 : undefined}
            autoComplete={isSignUp ? "new-password" : "current-password"}
          />
        </div>

        <AnimatePresence mode="wait">
          {(state.error || state.message) && (
            <motion.p
              key={state.error ?? state.message}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={state.error ? "text-sm text-red-500" : "text-sm text-emerald-500"}
              role="status"
            >
              {state.error ?? state.message}
            </motion.p>
          )}
        </AnimatePresence>

        <Button type="submit" size="lg" variant="accent" className="w-full" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          {isSignUp ? t.auth.submitSignup : t.auth.submitLogin}
        </Button>
      </form>
    </div>
  );
}
