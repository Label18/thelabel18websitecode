'use server'

import { revalidatePath } from 'next/cache'
import type { SupabaseClient } from '@supabase/supabase-js'
import { requireAdminPath } from '@/lib/admin-access'
import { BANNER_LIMITS, isBannerLink, isMissingBannersTable, type Banner, type BannerImageKind, type ImageInfo } from '@/lib/banners'
import { optimizeBanner } from './optimize'

// Returned rather than thrown: production builds hide thrown server action messages.
type Result = { ok: true; images?: ImageInfo[] } | { ok: false; error: string }

const PATH = '/admin/banners'
const BUCKET = 'home-banners'
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const SETUP = 'One setup step is needed: run supabase/migrations/add_home_banners.sql in the Supabase SQL editor.'

async function run(work: (db: SupabaseClient) => Promise<Result>): Promise<Result> {
  try {
    const result = await work(await requireAdminPath(PATH))
    if (result.ok) {
      revalidatePath(PATH)
      revalidatePath('/')
    }
    return result
  } catch (error) {
    if (isMissingBannersTable(error as { code?: string })) return { ok: false, error: SETUP }
    console.error('Banner update failed:', error)
    return { ok: false, error: 'Could not save. Please check your access and try again.' }
  }
}

const fail = (error: string): Result => ({ ok: false, error })

/** Only files uploaded here are ever deleted, never the images that come with the website. */
async function removeFiles(db: SupabaseClient, urls: (string | null | undefined)[]) {
  const paths = urls.map((url) => url?.split(`/${BUCKET}/`)[1]).filter((path): path is string => !!path)
  if (!paths.length) return
  const { error } = await db.storage.from(BUCKET).remove(paths)
  if (error) console.error('Could not delete old banner images:', error)
}

async function findBanner(db: SupabaseClient, id: string) {
  if (!UUID.test(id)) return null
  const { data, error } = await db.from('home_banners').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data as Banner | null
}

async function isLastVisible(db: SupabaseClient, id: string) {
  const { count, error } = await db.from('home_banners').select('id', { count: 'exact', head: true }).eq('is_visible', true).neq('id', id)
  if (error) throw error
  return count === 0
}
const KEEP_ONE = 'At least one banner must stay on. Turn on another banner first.'

export async function saveBanner(form: FormData): Promise<Result> {
  return run(async (db) => {
    const text = (name: string) => String(form.get(name) ?? '').trim()
    const id = text('id')
    const existing = id ? await findBanner(db, id) : null
    if (id && !existing) return fail('Banner not found.')

    const values: Partial<Banner> = {
      small_title: text('small_title'),
      title: text('title'),
      description: text('description'),
      mobile_focus: Math.min(100, Math.max(0, Math.round(Number(text('mobile_focus'))) || 0)),
      is_visible: text('is_visible') === 'true',
    }
    if (!values.title) return fail('Enter the main title.')
    for (const field of ['small_title', 'title', 'description'] as const) {
      if (values[field]!.length > BANNER_LIMITS[field]) return fail(`The ${field.replace('_', ' ')} can have up to ${BANNER_LIMITS[field]} letters.`)
    }
    for (const n of [1, 2] as const) {
      const label = text(`button${n}_text`)
      const link = text(`button${n}_link`)
      if (label.length > BANNER_LIMITS.button) return fail(`Button ${n} can have up to ${BANNER_LIMITS.button} letters.`)
      if (label && !isBannerLink(link)) return fail(`Choose where button ${n} opens.`)
      values[`button${n}_text`] = label
      values[`button${n}_link`] = label ? link : null
    }
    if (existing?.is_visible && !values.is_visible && (await isLastVisible(db, id))) return fail(KEEP_ONE)

    const fileOf = (kind: BannerImageKind) => {
      const file = form.get(`${kind}_file`)
      return file instanceof File && file.size > 0 ? file : null
    }
    if (!existing && !fileOf('desktop')) return fail('Choose the computer image.')

    // Optimise every image before anything is uploaded, so a bad file changes nothing.
    const ready: { kind: BannerImageKind; data: Buffer; info: ImageInfo }[] = []
    for (const kind of ['desktop', 'mobile'] as const) {
      const file = fileOf(kind)
      if (!file) continue
      try {
        ready.push({ kind, ...(await optimizeBanner(file, kind)) })
      } catch (error) {
        console.error('Banner image could not be read:', error)
        return fail(`The ${kind === 'desktop' ? 'computer' : 'phone'} image could not be read. Please use a JPG, PNG or WebP photo.`)
      }
    }

    const uploaded: string[] = []
    try {
      for (const { kind, data, info } of ready) {
        const path = `${crypto.randomUUID()}.webp`
        // Every upload gets a new name, so browsers may keep it for a year.
        const { error } = await db.storage.from(BUCKET).upload(path, data, { contentType: 'image/webp', cacheControl: '31536000' })
        if (error) {
          if (/bucket not found/i.test(error.message)) { await removeFiles(db, uploaded); return fail(SETUP) }
          throw error
        }
        const url = db.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
        uploaded.push(url)
        values[`${kind}_image`] = url
        values[`${kind}_info`] = info
      }
      if (text('remove_mobile') === 'true' && !values.mobile_image) {
        values.mobile_image = null
        values.mobile_info = null
      }

      if (existing) {
        const { error } = await db.from('home_banners').update(values).eq('id', id).select('id').single()
        if (error) throw error
      } else {
        const last = await db.from('home_banners').select('position').order('position', { ascending: false }).limit(1).maybeSingle()
        if (last.error) throw last.error
        const { error } = await db.from('home_banners').insert({ ...values, position: (last.data?.position ?? 0) + 1 }).select('id').single()
        if (error) throw error
      }
    } catch (error) {
      await removeFiles(db, uploaded)
      throw error
    }
    await removeFiles(db, [
      values.desktop_image && existing?.desktop_image,
      values.mobile_image !== undefined ? existing?.mobile_image : null,
    ])
    return { ok: true, images: ready.map(({ info }) => info) }
  })
}

export async function setBannerVisible(id: string, visible: boolean): Promise<Result> {
  return run(async (db) => {
    if (!(await findBanner(db, id))) return fail('Banner not found.')
    if (!visible && (await isLastVisible(db, id))) return fail(KEEP_ONE)
    const { error } = await db.from('home_banners').update({ is_visible: visible === true }).eq('id', id)
    if (error) throw error
    return { ok: true }
  })
}

/** Moves a banner one place earlier or later. */
export async function moveBanner(id: string, step: -1 | 1): Promise<Result> {
  return run(async (db) => {
    const { data, error } = await db.from('home_banners').select('id, position').order('position').order('created_at')
    if (error) throw error
    const from = data.findIndex((row) => row.id === id)
    const to = from + (step === -1 ? -1 : 1)
    if (from < 0 || to < 0 || to >= data.length) return { ok: true }
    const order = [...data]
    ;[order[from], order[to]] = [order[to], order[from]]
    for (const [index, row] of order.entries()) {
      if (row.position === index + 1) continue
      const result = await db.from('home_banners').update({ position: index + 1 }).eq('id', row.id)
      if (result.error) throw result.error
    }
    return { ok: true }
  })
}

export async function deleteBanner(id: string): Promise<Result> {
  return run(async (db) => {
    const banner = await findBanner(db, id)
    if (!banner) return fail('Banner not found.')
    if (banner.is_visible && (await isLastVisible(db, id))) return fail(KEEP_ONE)
    const { error } = await db.from('home_banners').delete().eq('id', id)
    if (error) throw error
    await removeFiles(db, [banner.desktop_image, banner.mobile_image])
    return { ok: true }
  })
}
