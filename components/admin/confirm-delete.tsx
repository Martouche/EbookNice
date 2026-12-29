"use client";

import { Loader2, Trash2 } from "lucide-react";
import { useTransition } from "react";
import type { FormState } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";

/** Suppression avec confirmation native (action irréversible) ; un échec est affiché, jamais ignoré. */
export function ConfirmDelete({ action, label }: { action: () => Promise<FormState>; label: string }) {
  const [pending, startTransition] = useTransition();

  const remove = () => {
    if (!window.confirm(`Supprimer définitivement « ${label} » ?`)) return;
    startTransition(async () => {
      const { error } = await action();
      if (error) window.alert(`« ${label} » n'a pas été supprimé : ${error}`);
    });
  };

  return (
    <Button size="icon" variant="ghost" type="button" onClick={remove} disabled={pending} aria-label={`Supprimer ${label}`}>
      {pending ? <Loader2 className="animate-spin" /> : <Trash2 className="text-red-500" />}
    </Button>
  );
}
