import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

/** Сервер ҳам расмларни шу ўлчамгача кичрайтиради: ундан каттасини юбориш — бекорга интернет сарфи. */
const MAX_SIDE = 1600;

export interface UploadFile {
  uri: string;
  name: string;
  type: string;
}

/**
 * Расмни юборишдан олдин кичрайтиради: узун томони 1600 пикселгача, JPEG 80%.
 * Телефон расми 3–5 МБ ўрнига тахминан 200–400 КБ бўлади, мобил интернетда тез юкланади.
 * Нимадир ишламаса, асл расм юборилади (сервер барибир кичрайтиради).
 */
export async function shrinkPhoto(a: { uri: string; width: number; height: number; fileName?: string | null; mimeType?: string | null }): Promise<UploadFile> {
  try {
    const ctx = ImageManipulator.manipulate(a.uri);
    if (a.width > MAX_SIDE || a.height > MAX_SIDE) {
      ctx.resize(a.width >= a.height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    }
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
    return { uri: out.uri, name: "photo.jpg", type: "image/jpeg" };
  } catch {
    const type = a.mimeType ?? "image/jpeg";
    return { uri: a.uri, name: a.fileName ?? `photo.${type.split("/")[1] ?? "jpg"}`, type };
  }
}
