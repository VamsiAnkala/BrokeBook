import { siAmericanexpress, siDinersclub, siMastercard, siVisa } from 'simple-icons';
import { formatCardNumber } from '../core/catalog/card-number';
import { CARD_IMAGES, findBank, findDesign } from '../core/catalog/cards';
import type { CardDesign } from '../core/catalog/cards';

export interface CardImageInput {
  bank: string;
  name: string;
  /** Digits only. */
  number: string;
  /** MM/YY */
  expiry: string;
  network: string;
  /** Fallback colour for cards that are not in the catalog. */
  color: string;
}

const W = 1600;
const H = Math.round(W / 1.586);
const PAD = Math.round(W * 0.06);
const MONO = '"SF Mono", ui-monospace, Menlo, Consolas, "Courier New", monospace';
const SANS = '"Plus Jakarta Sans", Inter, system-ui, -apple-system, "Segoe UI", sans-serif';

const NETWORK_PATHS: Record<string, string> = {
  visa: siVisa.path,
  mastercard: siMastercard.path,
  amex: siAmericanexpress.path,
  diners: siDinersclub.path,
};

const CONTACTLESS = 'M8.5 8.5a5 5 0 0 1 0 7M12 6a9 9 0 0 1 0 12M15.5 3.5a13 13 0 0 1 0 17';

/**
 * Draws a card (full number and expiry included) to a PNG, in the same look as the thumbnails.
 * Uses a canvas directly instead of screenshotting the DOM, which is unreliable in iOS Safari.
 * The CVV is never part of this image.
 */
export async function renderCardImage(input: CardImageInput): Promise<Blob> {
  await document.fonts?.ready;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not supported in this browser');

  const design = findDesign(input.bank, input.name);
  const photo = design && CARD_IMAGES.has(design.id) ? await loadImage(`/cards/${design.id}.png`).catch(() => null) : null;

  roundedRect(ctx, 0, 0, W, H, Math.round(W * 0.045));
  ctx.clip();

  let ink = design?.ink === 'dark' ? '#14161c' : '#ffffff';
  if (photo) {
    drawCover(ctx, photo);
    const band = ctx.createLinearGradient(0, H * 0.45, 0, H);
    band.addColorStop(0, 'rgba(0,0,0,0)');
    band.addColorStop(1, 'rgba(0,0,0,0.72)');
    ctx.fillStyle = band;
    ctx.fillRect(0, H * 0.45, W, H * 0.55);
    ink = '#ffffff';
    drawNumberBlock(ctx, input, ink, { number: 0.76, label: 0.845, expiry: 0.92 });
  } else {
    drawArtwork(ctx, input, design);
    drawNumberBlock(ctx, input, ink, { number: 0.6, label: 0.72, expiry: 0.8 });
    drawChrome(ctx, input, design, ink);
  }

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not create the image'))), 'image/png');
  });
}

function drawArtwork(ctx: CanvasRenderingContext2D, input: CardImageInput, design: CardDesign | undefined): void {
  const bg = ctx.createLinearGradient(0, 0, W, H);
  if (design) {
    bg.addColorStop(0, design.from);
    bg.addColorStop(1, design.to);
  } else {
    bg.addColorStop(0, input.color);
    bg.addColorStop(1, '#0b0b16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const radial = (cx: number, cy: number, r: number, rgb: string, alpha: number, stop: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(${rgb},${alpha})`);
    g.addColorStop(stop, `rgba(${rgb},0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  };

  switch (design?.look ?? 'glow') {
    case 'metal': {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 9;
      for (let x = -H; x < W + H; x += 32) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x - H * 0.27, H);
        ctx.stroke();
      }
      radial(W * 0.85, 0, W * 0.8, '255,255,255', 0.2, 0.55);
      break;
    }
    case 'waves':
      radial(W, H, W * 0.9, '255,255,255', 0.18, 0.6);
      radial(0, H, W * 0.7, '0,0,0', 0.25, 0.7);
      break;
    case 'plain':
      radial(W * 0.2, 0, W, '255,255,255', 0.14, 0.6);
      break;
    default:
      radial(W * 0.9, H * 0.1, W * 0.7, '255,255,255', 0.25, 0.6);
  }

  const gloss = ctx.createLinearGradient(0, 0, 0, H / 2);
  gloss.addColorStop(0, 'rgba(255,255,255,0.12)');
  gloss.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gloss;
  ctx.fillRect(0, 0, W, H / 2);
}

/** Wordmark, contactless symbol, chip, card name and network mark. */
function drawChrome(ctx: CanvasRenderingContext2D, input: CardImageInput, design: CardDesign | undefined, ink: string): void {
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';

  ctx.font = `800 ${Math.round(W * 0.052)}px ${SANS}`;
  ctx.fillText(findBank(input.bank)?.display ?? (input.bank || 'Bank'), PAD, PAD + Math.round(W * 0.042));

  ctx.save();
  ctx.translate(W - PAD - 104, PAD - 4);
  ctx.scale(104 / 24, 104 / 24);
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.8;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(CONTACTLESS));
  ctx.restore();

  const chip = ctx.createLinearGradient(PAD, 0, PAD + 192, 144);
  chip.addColorStop(0, '#f3dc9c');
  chip.addColorStop(0.5, '#caa24d');
  chip.addColorStop(1, '#f0d588');
  ctx.fillStyle = chip;
  ctx.globalAlpha = 0.92;
  roundedRect(ctx, PAD, Math.round(H * 0.25), 192, 144, 22);
  ctx.fill();
  ctx.globalAlpha = 1;

  const baseline = H - PAD;
  ctx.fillStyle = design?.accent ?? ink;
  ctx.font = `600 ${Math.round(W * 0.038)}px ${SANS}`;
  ctx.fillText(input.name, PAD, baseline);

  const path = NETWORK_PATHS[input.network];
  if (path) {
    ctx.save();
    ctx.translate(W - PAD - 160, baseline - 128);
    ctx.scale(160 / 24, 160 / 24);
    ctx.fillStyle = ink;
    ctx.fill(new Path2D(path));
    ctx.restore();
  } else if (input.network === 'rupay') {
    ctx.fillStyle = ink;
    ctx.font = `italic 800 ${Math.round(W * 0.05)}px ${SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText('RuPay', W - PAD, baseline);
    ctx.textAlign = 'left';
  }
}

function drawNumberBlock(
  ctx: CanvasRenderingContext2D,
  input: CardImageInput,
  ink: string,
  at: { number: number; label: number; expiry: number },
): void {
  ctx.fillStyle = ink;
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const number = formatCardNumber(input.number);
  const size = fitFont(ctx, number, MONO, 600, W - PAD * 2, 112);
  ctx.font = `600 ${size}px ${MONO}`;
  ctx.fillText(number, PAD, Math.round(H * at.number));

  ctx.globalAlpha = 0.7;
  ctx.font = `600 ${Math.round(W * 0.019)}px ${SANS}`;
  ctx.fillText('VALID THRU', PAD, Math.round(H * at.label));
  ctx.globalAlpha = 1;
  ctx.font = `600 ${Math.round(W * 0.042)}px ${MONO}`;
  ctx.fillText(input.expiry, PAD, Math.round(H * at.expiry));
}

function fitFont(ctx: CanvasRenderingContext2D, text: string, family: string, weight: number, maxWidth: number, start: number): number {
  let size = start;
  while (size > 40) {
    ctx.font = `${weight} ${size}px ${family}`;
    if (ctx.measureText(text).width <= maxWidth) break;
    size -= 4;
  }
  return size;
}

function drawCover(ctx: CanvasRenderingContext2D, img: HTMLImageElement): void {
  const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
  const w = img.naturalWidth * scale;
  const h = img.naturalHeight * scale;
  ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => (img.naturalWidth > 0 ? resolve(img) : reject(new Error('empty image')));
    img.onerror = () => reject(new Error(`Could not load ${src}`));
    img.src = src;
  });
}

/** Path-based rounded rectangle; ctx.roundRect is missing on older iOS versions. */
function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
