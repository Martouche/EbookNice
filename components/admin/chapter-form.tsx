"use client";

import { Loader2, Plus, Save } from "lucide-react";
import { saveChapter, type FormState } from "@/app/actions/admin";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import type { Chapter } from "@/lib/types";
import { useFormAction } from "@/lib/use-form-action";

export function ChapterForm({ chapter, className }: { chapter?: Chapter; className?: string }) {
  const [state, formProps, saving] = useFormAction<FormState>(saveChapter, {});
  const Icon = saving ? Loader2 : chapter ? Save : Plus;

  return (
    <form {...formProps} className={className}>
      {!chapter && <p className="font-mono text-[10px] tracking-[0.2em] text-ocre uppercase">Nouveau chapitre</p>}
      {chapter && <input type="hidden" name="id" value={chapter.id} />}
      <div className="grid gap-3 md:grid-cols-[5rem_1fr_1fr]">
        <Input name="order_index" type="number" defaultValue={chapter?.order_index ?? ""} placeholder="N°" aria-label="Ordre" />
        <Input name="title" required defaultValue={chapter?.title} placeholder="Titre" aria-label="Titre" />
        <Input name="slug" defaultValue={chapter?.slug} placeholder="slug (auto)" aria-label="Slug" className="font-mono" />
      </div>
      <Textarea name="description" defaultValue={chapter?.description ?? ""} placeholder="Chapô du chapitre" rows={2} aria-label="Description" />
      <div className="grid gap-3 md:grid-cols-[1fr_2fr]">
        <Input name="title_en" defaultValue={chapter?.title_en ?? ""} placeholder="🇬🇧 Title (EN)" aria-label="Titre anglais" />
        <Input name="description_en" defaultValue={chapter?.description_en ?? ""} placeholder="🇬🇧 Description (EN)" aria-label="Description anglaise" />
      </div>
      <Input name="cover_image" type="url" defaultValue={chapter?.cover_image ?? ""} placeholder="URL de couverture (Supabase Storage)" aria-label="Image de couverture" />
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" variant={chapter ? "outline" : "accent"} disabled={saving}>
          <Icon className={saving ? "animate-spin" : undefined} />
          {chapter ? "Enregistrer" : "Ajouter"}
        </Button>
        {state.error && <p role="alert" className="text-sm text-red-500">{state.error}</p>}
        {state.savedAt && !saving && <p role="status" className="text-sm text-emerald-500">Enregistré</p>}
      </div>
    </form>
  );
}
