import 'server-only'
import sharp from 'sharp'
import { BANNER_IMAGES, type BannerImageKind, type ImageInfo } from '@/lib/banners'

const QUALITIES = [82, 74, 66, 58]

/** Turns any photo into a WebP no wider than the banner needs, lowering the quality until the file is light. */
export async function optimizeBanner(file: File, kind: BannerImageKind): Promise<{ data: Buffer; info: ImageInfo }> {
  const { width, height, maxBytes } = BANNER_IMAGES[kind]
  const resized = await sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 100_000_000 })
    .rotate() // phone photos carry their direction separately
    .resize({ width, height: Math.round(height * 1.6), fit: 'inside', withoutEnlargement: true })
    .flatten({ background: '#ffffff' })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const { width: w, height: h, channels } = resized.info
  let data = Buffer.alloc(0)
  for (const quality of QUALITIES) {
    data = await sharp(resized.data, { raw: { width: w, height: h, channels } }).webp({ quality, effort: 5 }).toBuffer()
    if (data.length <= maxBytes) break
  }
  return { data, info: { width: w, height: h, bytes: data.length } }
}
