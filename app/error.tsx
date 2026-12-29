"use client";

import { useEffect } from "react";
import Link from "@/components/link";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/lib/i18n/client";

/** Panne passagère (base injoignable…) : message clair et nouvel essai, plutôt qu'une fausse page 404. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const { t } = useI18n();
  useEffect(() => console.error(error), [error]);

  return (
    <div role="alert" className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-[clamp(2.5rem,11vw,3.75rem)] leading-[1] text-balance break-words">{t.error.title}</h1>
      <p className="mt-4 text-muted-foreground">{t.error.lead}</p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button variant="accent" onClick={reset}>{t.error.retry}</Button>
        <Button asChild variant="outline">
          <Link href="/">{t.notFound.back}</Link>
        </Button>
      </div>
    </div>
  );
}
