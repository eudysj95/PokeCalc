// PokeCalc — Generate all app icons from assets/images/icon.png
// Usage: node scripts/generate-icons.mjs
//
// Reads icon.png (1024x1024 recommended) and generates:
//   - assets/images/icon.png                    (1024x1024, iOS/App)
//   - assets/images/android-icon-foreground.png (1024x1024, adaptive FG)
//   - assets/images/android-icon-background.png (1024x1024, adaptive BG)
//   - assets/images/android-icon-monochrome.png (1024x1024, monochrome)
//   - assets/images/splash-icon.png             (512x512)
//   - assets/images/favicon.png                 (48x48)
//
// Requires: sharp (npm i -D sharp)

import sharp from 'sharp';
import { existsSync, mkdirSync, copyFileSync, unlinkSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = join(__dirname, '..');
const IMAGES = join(ROOT, 'assets', 'images');
const SOURCE = join(IMAGES, 'icon.png');
const SOURCE_TMP = join(IMAGES, '.icon-source.tmp');

// Android adaptive icon: foreground is the artwork, background is a solid color.
// The safe zone for adaptive icons is 66/108 of the canvas — we pad the source
// so the full artwork sits inside the safe circle.
const ADAPTIVE_SIZE = 1024;
const SAFE_RATIO = 66 / 108;
const BG_COLOR = '#2f95dc'; // brand blue matches the app theme

async function main() {
  if (!existsSync(SOURCE)) {
    console.error(`Source not found: ${SOURCE}`);
    console.error('Place your 1024x1024 icon there first.');
    process.exit(1);
  }

  mkdirSync(IMAGES, { recursive: true });

  const meta = await sharp(SOURCE).metadata();
  console.log(`Source: ${meta.width}x${meta.height} (${meta.format})`);

  // Copy source to temp so we can overwrite icon.png safely
  copyFileSync(SOURCE, SOURCE_TMP);

  // 1. Main icon — resize to 1024x1024 with cover crop
  await sharp(SOURCE_TMP)
    .resize(1024, 1024, { fit: 'cover', position: 'centre' })
    .png()
    .toFile(join(IMAGES, 'icon.png'));
  console.log('✓ icon.png (1024x1024)');

  // 2. Android adaptive foreground — artwork scaled into safe zone, transparent padding
  const fgSize = Math.round(ADAPTIVE_SIZE * SAFE_RATIO);
  const fgPadding = Math.round((ADAPTIVE_SIZE - fgSize) / 2);
  const fgBuffer = await sharp(SOURCE_TMP)
    .resize(fgSize, fgSize, { fit: 'cover', position: 'centre' })
    .png()
    .toBuffer();
  await sharp({
    create: {
      width: ADAPTIVE_SIZE,
      height: ADAPTIVE_SIZE,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([{ input: fgBuffer, top: fgPadding, left: fgPadding }])
    .png()
    .toFile(join(IMAGES, 'android-icon-foreground.png'));
  console.log('✓ android-icon-foreground.png (1024x1024)');

  // 3. Android adaptive background — solid brand color
  await sharp({
    create: {
      width: ADAPTIVE_SIZE,
      height: ADAPTIVE_SIZE,
      channels: 4,
      background: BG_COLOR,
    },
  })
    .png()
    .toFile(join(IMAGES, 'android-icon-background.png'));
  console.log('✓ android-icon-background.png (1024x1024)');

  // 4. Android monochrome — grayscale silhouette of the artwork
  await sharp(SOURCE_TMP)
    .resize(ADAPTIVE_SIZE, ADAPTIVE_SIZE, { fit: 'cover', position: 'centre' })
    .grayscale()
    .png()
    .toFile(join(IMAGES, 'android-icon-monochrome.png'));
  console.log('✓ android-icon-monochrome.png (1024x1024)');

  // 5. Splash icon — 512x512, contain (no crop, transparent padding)
  await sharp(SOURCE_TMP)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toFile(join(IMAGES, 'splash-icon.png'));
  console.log('✓ splash-icon.png (512x512)');

  // 6. Favicon — 48x48
  await sharp(SOURCE_TMP)
    .resize(48, 48, { fit: 'cover', position: 'centre' })
    .png()
    .toFile(join(IMAGES, 'favicon.png'));
  console.log('✓ favicon.png (48x48)');

  // Cleanup temp file
  try { unlinkSync(SOURCE_TMP); } catch {}

  console.log('\nAll icons generated.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
