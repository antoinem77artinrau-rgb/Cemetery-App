/**
 * Shrinks a phone photo in the browser before uploading. Phone pictures are
 * often 5–12 MB; a 2400-pixel JPEG keeps handwriting readable for the AI
 * and for people, uploads quickly on cemetery Wi-Fi, and keeps storage cheap.
 */
export async function shrinkImage(file: File, maxSide = 2400, quality = 0.85): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file; // Browser can't decode it (e.g. some HEIC files): upload as-is.
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();
  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process photo"))), "image/jpeg", quality),
  );
}

export function newPhotoPath(cemeteryId: string, folder: "ledger" | "plots") {
  const stamp = new Date().toISOString().slice(0, 10);
  return `${cemeteryId}/${folder}/${stamp}-${crypto.randomUUID()}.jpg`;
}
