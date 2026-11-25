// Generates PWA icons from the brand mark in app/icon.svg.
// Run: node scripts/gen-pwa-icons.mjs
// Needs sharp, which is installed as an optional dependency of next; if it is
// missing, run `bun add -d sharp` first.
//
// Outputs into public/:
//   icon-192.png            — "any" purpose, transparent corners
//   icon-512.png            — "any" purpose, transparent corners
//   icon-512-maskable.png   — full-bleed #0B1220, glyph in the 80% safe zone
//   apple-touch-icon.png    — 180px, opaque (iOS rounds the corners itself)
import sharp from "sharp";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const BG = "#0B1220"; // matches the rounded-rect background in app/icon.svg

const svg = await readFile(join(root, "app/icon.svg"));
const pub = (name) => join(root, "public", name);

// "any" icons — keep the SVG's own rounded rect + transparent corners.
await sharp(svg, { density: 384 }).resize(192, 192).png().toFile(pub("icon-192.png"));
await sharp(svg, { density: 384 }).resize(512, 512).png().toFile(pub("icon-512.png"));

// Maskable — flatten onto the brand bg (fills the rounded-rect's transparent
// corners), shrink the mark to the 80% safe zone, then pad back to 512 so the
// platform mask never clips the glyph.
const inner = await sharp(svg, { density: 384 })
  .resize(410, 410)
  .flatten({ background: BG })
  .png()
  .toBuffer();
await sharp(inner)
  .extend({ top: 51, bottom: 51, left: 51, right: 51, background: BG })
  .png()
  .toFile(pub("icon-512-maskable.png"));

// Apple touch icon — opaque, square; iOS applies its own corner radius.
await sharp(svg, { density: 384 })
  .resize(180, 180)
  .flatten({ background: BG })
  .png()
  .toFile(pub("apple-touch-icon.png"));

console.log("PWA icons written to public/");
