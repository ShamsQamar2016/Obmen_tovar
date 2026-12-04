/**
 * Расмни юклашдан олдин телефоннинг ўзида кичрайтиради (энг узун томони 1600px, JPEG).
 * 10–20 МБ ли камера расми ~300 КБ бўлади: мобил интернетда тез юкланади.
 * Браузер очолмаса (масалан, HEIC), асл файлни ўзгартирмай қайтаради — сервер ўзи текширади.
 */
export async function shrinkImage(file: File, max = 1600, quality = 0.85): Promise<Blob> {
  if (typeof createImageBitmap !== "function") return file;
  let bmp: ImageBitmap;
  try {
    // imageOrientation: телефон ёнбош сақлаган расмни тўғрилайди.
    bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return file;
  }
  try {
    const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
    // Кичик расм ва ўзи JPEG бўлса — тегмаймиз.
    if (scale === 1 && file.type === "image/jpeg" && file.size < 1.5 * 1024 * 1024) return file;
    const w = Math.round(bmp.width * scale);
    const h = Math.round(bmp.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#fff"; // шаффоф PNG қора бўлиб қолмаслиги учун
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
    return blob && blob.size < file.size ? blob : file;
  } finally {
    bmp.close();
  }
}
