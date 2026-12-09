import sharp from "sharp";

export const POSTER_WIDTH = 520;
export const PHOTO_WIDTH = 440;

export async function writeWebp(bytes, destination, width) {
  await sharp(bytes)
    .rotate()
    .resize({ width, withoutEnlargement: true })
    .webp({ quality: 72 })
    .toFile(destination);
}
