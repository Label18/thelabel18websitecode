import type { SupabaseClient } from '@supabase/supabase-js'

export type ImageInfo = { width: number; height: number; bytes: number }

export type Banner = {
  id: string
  small_title: string
  title: string
  description: string
  button1_text: string
  button1_link: string | null
  button2_text: string
  button2_link: string | null
  desktop_image: string
  desktop_info: ImageInfo | null
  /** Phones use the computer image when this is empty. */
  mobile_image: string | null
  mobile_info: ImageInfo | null
  /** Which part of the computer image phones show, from 0 (left) to 100 (right). */
  mobile_focus: number
  position: number
  is_visible: boolean
}

export type BannerImageKind = 'desktop' | 'mobile'

/** The size to upload, the narrowest that still looks sharp, and the file size to aim for after optimising. */
export const BANNER_IMAGES: Record<BannerImageKind, { label: string; width: number; height: number; minWidth: number; maxBytes: number }> = {
  desktop: { label: 'Computer image', width: 2400, height: 1000, minWidth: 1600, maxBytes: 400 * 1024 },
  mobile: { label: 'Phone image', width: 1080, height: 1350, minWidth: 750, maxBytes: 220 * 1024 },
}

export const BANNER_LIMITS = { small_title: 40, title: 40, description: 160, button: 24 }

export const formatBytes = (bytes: number) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`)

/** Advice when an image will look blurry or lose a lot at the edges, or null when it fits well. */
export function imageAdvice(kind: BannerImageKind, { width, height }: { width: number; height: number }) {
  const best = BANNER_IMAGES[kind]
  const size = `${best.width} × ${best.height}`
  if (width < best.minWidth) return `This image is small and can look blurry. Best size: ${size}.`
  const shape = width / height / (best.width / best.height)
  if (shape < 0.7) return `This image is taller than the banner, so the bottom will be cut. Best size: ${size}.`
  if (shape > 1.3) return `This image is wider than the banner, so the sides will be cut. Best size: ${size}.`
  return null
}

/** Links inside the website, or a full https address. */
export const isBannerLink = (link: string) => /^\/(?![/\\])\S*$/.test(link) || /^https:\/\/[^\s/]+\.\S+$/.test(link)

const builtIn = (id: string, small_title: string, title: string, description: string, desktop_image: string, mobile_focus: number): Banner => ({
  id, small_title, title, description, desktop_image, mobile_focus,
  button1_text: 'EXPLORE CLOTHING', button1_link: null,
  button2_text: '+ FINE JEWELLERY', button2_link: null,
  desktop_info: null, mobile_image: null, mobile_info: null, position: 0, is_visible: true,
})

/** Shown until add_home_banners.sql has been run. */
export const DEFAULT_BANNERS: Banner[] = [
  builtIn('royal-palace-group', 'IMPERIAL PALATIAL', 'ROYAL COUTURE', 'Handcrafted Palatial Lehengas, Handloom Silks & 22K Traditional Polki Jewellery curated for royal celebrations.', '/bannersections1.webp', 85),
  builtIn('lilac-palace-saree', 'ARTISANAL LILAC', 'PALACE SAREE', 'Handcrafted Lilac Embroidered Silks & Palatial Twilight Elegance.', '/bannersections2.webp', 62),
  builtIn('azure-palace-saree', 'AZURE ELEGANCE', 'PALACE SAREE', 'Handcrafted Blue Embroidered Silks & Palatial Elegance.', '/hero_slide_1.webp', 75),
  builtIn('crimson-royal-couture', 'CRIMSON PALATIAL', 'ROYAL COUTURE', 'Handcrafted Crimson Lehengas, Handloom Silks & 22K Traditional Polki Jewellery curated for royal celebrations.', '/hero_slide_4_fixed.webp', 75),
  builtIn('amethyst-regal-gown', 'AMETHYST REGAL', 'EVENING COUTURE', 'Majestic Purple Embroideries and Regal Silks capturing the essence of twilight celebrations.', '/hero_slide_3.webp', 75),
]

/** True when the home_banners table has not been created yet. */
export const isMissingBannersTable = (error: { code?: string }) => error.code === '42P01' || error.code === 'PGRST205'

/** The banners shoppers see. Throws on a failed request, so the cached page keeps its last good banners. */
export async function fetchBanners(db: SupabaseClient): Promise<Banner[]> {
  const { data, error } = await db.from('home_banners').select('*').eq('is_visible', true).order('position').order('created_at')
  if (error && !isMissingBannersTable(error)) throw error
  return data?.length ? (data as Banner[]) : DEFAULT_BANNERS
}
