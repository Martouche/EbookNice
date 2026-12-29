"use client";

import { startTransition, useActionState, type FormEvent } from "react";

/**
 * `useActionState` pour un formulaire dont la saisie doit survivre à une erreur. React vide les champs après chaque
 * action de formulaire, même refusée (mot de passe erroné, slug déjà pris…) : on déclenche donc l'action nous-mêmes.
 * `action` reste posé sur le <form> pour qu'il fonctionne avant l'hydratation. Usage : <form {...formProps}>.
 */
export function useFormAction<S>(serverAction: (state: Awaited<S>, formData: FormData) => S | Promise<S>, initial: Awaited<S>) {
  const [state, action, pending] = useActionState(serverAction, initial);
  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => action(formData));
  };
  return [state, { action, onSubmit }, pending] as const;
}
