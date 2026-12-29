import { deleteChapter } from "@/app/actions/admin";
import { ChapterForm } from "@/components/admin/chapter-form";
import { ConfirmDelete } from "@/components/admin/confirm-delete";
import { getChapters } from "@/lib/data";

export default async function AdminChaptersPage() {
  const chapters = await getChapters({ raw: true });

  return (
    <div className="space-y-4">
      <h1 className="mb-6 font-display text-5xl">Chapitres</h1>

      {chapters.map((chapter) => (
        <div key={chapter.id} className="flex gap-2 rounded-3xl border border-line bg-card p-5">
          <ChapterForm chapter={chapter} className="flex-1 space-y-3" />
          <ConfirmDelete action={deleteChapter.bind(null, chapter.id)} label={chapter.title} />
        </div>
      ))}

      {/* key : formulaire vidé une fois le chapitre créé. */}
      <ChapterForm key={chapters.length} className="space-y-3 rounded-3xl border border-dashed border-line-strong p-5" />
    </div>
  );
}
