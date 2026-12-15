import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const mobileDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const sourceDir = path.resolve(mobileDir, '..', 'brand', 'svg')
const assetsDir = path.join(mobileDir, 'assets', 'brand')
const webDir = path.join(mobileDir, 'web')
const LIGHT_BACKGROUND = '#F5F5F5'
const MASKABLE_BACKGROUND = '#CE1920'

const files = {
  icon: 'icon.svg',
  iconWhite: 'icon-white.svg',
  horizontal: 'logo-horizontal.svg',
  horizontalWhite: 'logo-horizontal-white.svg',
}

const logos = Object.fromEntries(
  await Promise.all(
    Object.entries(files).map(async ([key, filename]) => [
      key,
      await readFile(path.join(sourceDir, filename), 'utf8'),
    ]),
  ),
)

function svgParts(svg) {
  const match = svg.match(/^\s*<svg\b([^>]*)>([\s\S]*)<\/svg>\s*$/)
  const viewBox = match?.[1].match(/\bviewBox="([^"]+)"/)?.[1]
  if (!match || !viewBox) throw new Error('Brand SVG is missing its viewBox.')

  const [x, y, width, height] = viewBox.trim().split(/[ ,]+/).map(Number)
  if (![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) {
    throw new Error('Invalid brand SVG viewBox: ' + viewBox)
  }

  return { attributes: match[1], body: match[2], viewBox, x, y, width, height }
}

function svgAtSize(svg, width, height) {
  const { attributes, body } = svgParts(svg)
  return '<svg' + attributes + ' width="' + width + '" height="' + height + '">' + body + '</svg>'
}

function containedSize(svg, maxWidth, maxHeight) {
  const { width, height } = svgParts(svg)
  const scale = Math.min(maxWidth / width, maxHeight / height)
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale)),
  }
}

async function rasterize(svg, maxWidth, maxHeight) {
  const dimensions = containedSize(svg, maxWidth, maxHeight)
  const png = await sharp(Buffer.from(svgAtSize(svg, dimensions.width, dimensions.height)))
    .png()
    .toBuffer()
  return { png, ...dimensions }
}

function circleBounds(svg, size, diameterFraction) {
  const { width, height } = svgParts(svg)
  const diameter = size * diameterFraction
  const ratio = width / height
  return {
    width: (diameter * ratio) / Math.sqrt(1 + ratio ** 2),
    height: diameter / Math.sqrt(1 + ratio ** 2),
  }
}

async function squareImage(
  svg,
  size,
  background,
  safeCircleFraction = null,
  safeSquareFraction = null,
) {
  const bounds = safeCircleFraction !== null
    ? circleBounds(svg, size, safeCircleFraction)
    : safeSquareFraction !== null
      ? { width: size * safeSquareFraction, height: size * safeSquareFraction }
      : { width: size * 0.8, height: size * 0.8 }
  const mark = await rasterize(svg, bounds.width, bounds.height)
  const transparent = background === null
  const canvas = sharp({
    create: {
      width: size,
      height: size,
      channels: 4,
      background: transparent ? { r: 0, g: 0, b: 0, alpha: 0 } : background,
    },
  }).composite([{
    input: mark.png,
    left: Math.floor((size - mark.width) / 2),
    top: Math.floor((size - mark.height) / 2),
  }])

  return transparent
    ? canvas.png().toBuffer()
    : canvas.flatten({ background }).removeAlpha().png().toBuffer()
}

await mkdir(assetsDir, { recursive: true })
await mkdir(path.join(webDir, 'icons'), { recursive: true })

await Promise.all([
  ...Object.entries(files).map(([key, filename]) =>
    writeFile(path.join(assetsDir, filename), logos[key]),
  ),
  writeFile(path.join(webDir, 'favicon.svg'), logos.icon),
])

const appIcon = await squareImage(logos.icon, 1024, LIGHT_BACKGROUND)
await writeFile(path.join(assetsDir, 'app-icon-1024.png'), appIcon)
await writeFile(
  path.join(assetsDir, 'adaptive-foreground.png'),
  await squareImage(logos.iconWhite, 432, null, null, 66 / 108),
)
await writeFile(
  path.join(assetsDir, 'splash-horizontal.png'),
  (await rasterize(logos.horizontal, 960, 960)).png,
)
await writeFile(
  path.join(assetsDir, 'splash-android12.png'),
  await squareImage(logos.icon, 1152, null, 2 / 3),
)

const notificationDirectories = [
  ['drawable-mdpi', 24],
  ['drawable-hdpi', 36],
  ['drawable-xhdpi', 48],
  ['drawable-xxhdpi', 72],
  ['drawable-xxxhdpi', 96],
]
const resDir = path.join(mobileDir, 'android', 'app', 'src', 'main', 'res')
for (const [directory, size] of notificationDirectories) {
  const outputDir = path.join(resDir, directory)
  await mkdir(outputDir, { recursive: true })
  await writeFile(
    path.join(outputDir, 'ic_stat_astore.png'),
    await squareImage(logos.iconWhite, size, null),
  )
}

await writeFile(
  path.join(webDir, 'favicon.png'),
  await squareImage(logos.icon, 32, LIGHT_BACKGROUND),
)
await writeFile(
  path.join(webDir, 'apple-touch-icon.png'),
  await squareImage(logos.icon, 180, LIGHT_BACKGROUND),
)

for (const size of [192, 512]) {
  await Promise.all([
    writeFile(
      path.join(webDir, 'icons', 'Icon-' + size + '.png'),
      await squareImage(logos.icon, size, LIGHT_BACKGROUND),
    ),
    writeFile(
      path.join(webDir, 'icons', 'Icon-maskable-' + size + '.png'),
      await squareImage(logos.iconWhite, size, MASKABLE_BACKGROUND, 0.8),
    ),
  ])
}

console.log('AStore mobile brand assets generated with sharp ' + sharp.versions.sharp)
