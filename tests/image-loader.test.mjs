import { test } from 'node:test'
import assert from 'node:assert/strict'
import imageLoader, { originalImageUrl } from '../lib/image-loader.ts'

const photo = 'https://shop.supabase.co/storage/v1/object/public/product-images/a.webp'

test('stored photos are requested in the size shown, and lead back to the full photo', () => {
  const small = imageLoader({ src: photo, width: 384 })
  assert.equal(small, 'https://shop.supabase.co/storage/v1/render/image/public/product-images/a.webp?width=384&quality=75&resize=contain')
  assert.equal(originalImageUrl(small), photo)
  assert.match(imageLoader({ src: photo + '?v=2', width: 9000 }), /a\.webp\?width=2400&/)
})
test('website images, drawings and animations stay as they are', () => {
  for (const src of [photo.replace('.webp', '.svg'), photo.replace('.webp', '.gif')]) assert.equal(imageLoader({ src, width: 384 }), src)
  assert.equal(imageLoader({ src: '/logo.jpg', width: 96 }), imageLoader({ src: '/logo.jpg', width: 640 }))
  assert.equal(originalImageUrl(photo), null)
})
