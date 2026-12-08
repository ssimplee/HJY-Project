import { ImageOff } from "lucide-react";

/** Item photos from signed URLs, with a clear placeholder when there is no photo (demo data or removed for privacy). */
export function ItemPhotos({ photos }: { photos: { path: string | null; signedUrl: string | null }[] }) {
  const shown = photos.filter((p) => p.signedUrl);
  if (!shown.length) {
    return (
      <div className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg bg-muted text-center text-sm text-muted-foreground">
        <ImageOff className="size-8" aria-hidden />
        No photo for this item
        <span className="text-xs">(demo data, or photo removed for privacy)</span>
      </div>
    );
  }
  return (
    <>
      {shown.map((s, i) => (
        <img key={s.path ?? i} src={s.signedUrl!} alt={i === 0 ? "Whole item" : "Size label"} className="w-full rounded-lg object-contain" />
      ))}
    </>
  );
}
