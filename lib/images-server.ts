import "server-only";
import sharp from "sharp";

/**
 * Photo du Storage recadrée en JPEG, sous forme de data URL. Le moteur d'images de partage (next/og) ne lit pas
 * le WebP, format de toutes nos photos : sans conversion, le fond reste noir. `null` si la photo est inaccessible.
 */
export async function photoAsJpegDataUrl(url: string, width: number, height: number): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const jpeg = await sharp(Buffer.from(await res.arrayBuffer())).resize(width, height, { fit: "cover" }).jpeg({ quality: 80 }).toBuffer();
    return `data:image/jpeg;base64,${jpeg.toString("base64")}`;
  } catch (error) {
    console.error("[og] photo illisible :", url, error);
    return null;
  }
}

/** next/og ne produit que du PNG (plus de 1 Mo avec une photo) : trop lourd pour l'aperçu de certaines messageries. */
export async function toJpegResponse(png: Response): Promise<Response> {
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 82 }).toBuffer();
  const headers = new Headers(png.headers);
  headers.set("Content-Type", "image/jpeg");
  headers.delete("Content-Length");
  return new Response(new Uint8Array(jpeg), { headers });
}
