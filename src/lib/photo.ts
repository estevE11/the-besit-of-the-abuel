import { t as tr } from "./language";
export async function preparePhoto(file: File): Promise<Blob> {
  if (!file.size)
    throw new Error(
      tr("The camera returned an empty photo. Please try again."),
    );
  if (file.size > 20 * 1024 * 1024)
    throw new Error(tr("Choose a picture under 20 MB."));
  // Phones may omit MIME metadata. Let the browser decoder validate the bytes.
  const type = file.type.toLowerCase();
  if (type && type !== "application/octet-stream" && !type.startsWith("image/"))
    throw new Error(tr("Choose a JPG, PNG or WebP picture."));
  let source: ImageBitmap | HTMLImageElement;
  let bitmap: ImageBitmap | undefined;
  let url: string | undefined;
  try {
    try {
      bitmap = await createImageBitmap(file);
      source = bitmap;
    } catch {
      // Safari can display camera images that createImageBitmap cannot decode.
      url = URL.createObjectURL(file);
      source = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () =>
          reject(
            new Error(
              tr(
                "This image format could not be opened. Please choose a JPG, PNG or WebP.",
              ),
            ),
          );
        image.src = url!;
      });
    }
    const width =
      source instanceof HTMLImageElement ? source.naturalWidth : source.width;
    const height =
      source instanceof HTMLImageElement ? source.naturalHeight : source.height;
    if (!width || !height)
      throw new Error(tr("Could not prepare this picture."));
    const scale = Math.min(1, 1200 / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error(tr("Could not prepare this picture."));
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (blob) =>
          blob
            ? resolve(blob)
            : reject(new Error(tr("Could not prepare this picture."))),
        "image/jpeg",
        0.78,
      ),
    );
  } finally {
    bitmap?.close();
    if (url) URL.revokeObjectURL(url);
  }
}
