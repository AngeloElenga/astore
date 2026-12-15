import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const webDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const brandDir = path.resolve(webDir, '..', 'brand', 'svg')
const publicDir = path.join(webDir, 'public')
const iconsDir = path.join(publicDir, 'icons')
const appDir = path.join(webDir, 'app')
const LIGHT_BACKGROUND = '#F5F5F5'
const MASKABLE_BACKGROUND = '#CE1920'

const sourceFiles = {
  icon: 'icon.svg',
  iconWhite: 'icon-white.svg',
  horizontal: 'logo-horizontal.svg',
  horizontalWhite: 'logo-horizontal-white.svg',
}

const source = Object.fromEntries(
  await Promise.all(
    Object.entries(sourceFiles).map(async ([key, file]) => [key, await readFile(path.join(brandDir, file), 'utf8')]),
  ),
)

function getSvgParts(svg) {
  const match = svg.match(/^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/)
  const viewBox = match?.[1].match(/\bviewBox="([^"]+)"/)?.[1]
  if (!match || !viewBox) throw new Error('Source brand SVG must have a viewBox.')

  const [x, y, width, height] = viewBox.trim().split(/[ ,]+/).map(Number)
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error(`Invalid brand SVG viewBox: ${viewBox}`)
  }

  return { attributes: match[1], body: match[2], viewBox, width, height }
}

function sizedSvg(svg, width, height) {
  const { attributes, body } = getSvgParts(svg)
  return `<svg${attributes} width="${width}" height="${height}">${body}</svg>`
}

function containedSize(svg, maxWidth, maxHeight) {
  const { width, height } = getSvgParts(svg)
  const scale = Math.min(maxWidth / width, maxHeight / height)
  return { width: Math.max(1, Math.floor(width * scale)), height: Math.max(1, Math.floor(height * scale)) }
}

async function rasterizeContained(svg, maxWidth, maxHeight) {
  const dimensions = containedSize(svg, maxWidth, maxHeight)
  const png = await sharp(Buffer.from(sizedSvg(svg, dimensions.width, dimensions.height))).png().toBuffer()
  return { png, ...dimensions }
}

async function squareIcon(svg, size, background, safeCircle = false) {
  const { width: sourceWidth, height: sourceHeight } = getSvgParts(svg)
  let maxWidth = size * 0.8
  let maxHeight = size * 0.8

  if (safeCircle) {
    const circleDiameter = size * 0.8
    const ratio = sourceWidth / sourceHeight
    maxWidth = (circleDiameter * ratio) / Math.sqrt(1 + ratio ** 2)
    maxHeight = circleDiameter / Math.sqrt(1 + ratio ** 2)
  }

  const mark = await rasterizeContained(svg, maxWidth, maxHeight)
  return sharp({
    create: { width: size, height: size, channels: 3, background },
  })
    .composite([{ input: mark.png, left: Math.floor((size - mark.width) / 2), top: Math.floor((size - mark.height) / 2) }])
    .png()
    .toBuffer()
}

function icoFromPngs(frames) {
  const header = Buffer.alloc(6 + frames.length * 16)
  header.writeUInt16LE(0, 0)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(frames.length, 4)

  let offset = header.length
  frames.forEach(({ size, png }, index) => {
    const entry = 6 + index * 16
    header.writeUInt8(size === 256 ? 0 : size, entry)
    header.writeUInt8(size === 256 ? 0 : size, entry + 1)
    header.writeUInt8(0, entry + 2)
    header.writeUInt8(0, entry + 3)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(png.length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += png.length
  })

  return Buffer.concat([header, ...frames.map(({ png }) => png)])
}

await mkdir(iconsDir, { recursive: true })
await Promise.all([
  rm(path.join(publicDir, 'icon-dark-32x32.png'), { force: true }),
  rm(path.join(publicDir, 'icon-light-32x32.png'), { force: true }),
])

// Keep the four supplied logos byte-for-byte; the maskable SVG only composes the white source mark on its required background.
await Promise.all([
  writeFile(path.join(publicDir, 'icon.svg'), source.icon),
  writeFile(path.join(publicDir, 'icon-white.svg'), source.iconWhite),
  writeFile(path.join(publicDir, 'logo-horizontal.svg'), source.horizontal),
  writeFile(path.join(publicDir, 'logo-horizontal-white.svg'), source.horizontalWhite),
  writeFile(path.join(iconsDir, 'astore.svg'), source.icon),
])

const whiteParts = getSvgParts(source.iconWhite)
const circleDiameter = 512 * 0.8
const whiteRatio = whiteParts.width / whiteParts.height
const maskWidth = Math.floor((circleDiameter * whiteRatio) / Math.sqrt(1 + whiteRatio ** 2))
const maskHeight = Math.floor(circleDiameter / Math.sqrt(1 + whiteRatio ** 2))
const maskX = Math.floor((512 - maskWidth) / 2)
const maskY = Math.floor((512 - maskHeight) / 2)
const maskableSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><rect width="512" height="512" fill="${MASKABLE_BACKGROUND}"/><svg x="${maskX}" y="${maskY}" width="${maskWidth}" height="${maskHeight}" viewBox="${whiteParts.viewBox}" preserveAspectRatio="xMidYMid meet">${whiteParts.body}</svg></svg>`
await writeFile(path.join(iconsDir, 'astore-maskable.svg'), maskableSvg)

for (const size of [192, 512]) {
  await Promise.all([
    writeFile(path.join(iconsDir, `icon-${size}.png`), await squareIcon(source.icon, size, LIGHT_BACKGROUND)),
    writeFile(path.join(iconsDir, `maskable-${size}.png`), await squareIcon(source.iconWhite, size, MASKABLE_BACKGROUND, true)),
  ])
}

await writeFile(path.join(publicDir, 'apple-icon.png'), await squareIcon(source.icon, 180, LIGHT_BACKGROUND))

const faviconFrames = await Promise.all(
  [16, 32, 48].map(async (size) => ({
    size,
    png: await squareIcon(source.icon, size, LIGHT_BACKGROUND),
  })),
)
await writeFile(path.join(appDir, 'favicon.ico'), icoFromPngs(faviconFrames))

const wordmark = await rasterizeContained(source.horizontal, 500, 500)
await writeFile(path.join(publicDir, 'logo-horizontal-500.png'), wordmark.png)

const ogCanvas = sharp({
  create: { width: 1200, height: 630, channels: 3, background: LIGHT_BACKGROUND },
})
await writeFile(
  path.join(appDir, 'opengraph-image.png'),
  await ogCanvas
    .composite([{ input: wordmark.png, left: Math.floor((1200 - wordmark.width) / 2), top: Math.floor((630 - wordmark.height) / 2) }])
    .png()
    .toBuffer(),
)

console.log('AStore web brand assets generated with sharp', sharp.versions.sharp)
