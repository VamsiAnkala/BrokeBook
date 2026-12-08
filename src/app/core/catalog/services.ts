import type { SimpleIcon } from 'simple-icons';
import {
  si1password, siAnthropic, siApplemusic, siAppletv, siAudible, siBitwarden, siClaude, siCrunchyroll, siDeezer,
  siDropbox, siDuolingo, siEvernote, siExpressvpn, siFigma, siGithub, siGoogledrive, siGooglegemini,
  siGrammarly, siHbomax, siHeadspace, siIcloud, siMedium, siNetflix, siNordvpn, siNotion, siParamountplus,
  siPerplexity, siPlaystation, siProton, siSpotify, siSubstack, siSwiggy, siTidal, siTodoist, siYoutube,
  siYoutubemusic, siZomato,
} from 'simple-icons';

export interface Service {
  key: string;
  name: string;
  category: string;
  /** Other names people type, so "Hotstar" or "iCloud 2TB" still finds the right logo. */
  aliases: string[];
  /** Real vector brand logo (CC0 icon set). Absent where the brand is not in that set. */
  icon?: SimpleIcon;
  /** Brand colour for the tile. */
  color: string;
  /** Short monogram shown when there is no vector logo. */
  mono: string;
  featured?: boolean;
}

/**
 * Brands whose official logo file you have added under public/logos/<key>.svg.
 * Add a key here after dropping the file in and it replaces the monogram tile.
 */
export const LOGO_FILES = new Set<string>([]);

const svc = (key: string, name: string, category: string, o: Partial<Service> = {}): Service => ({
  key,
  name,
  category,
  aliases: [],
  color: o.icon ? `#${o.icon.hex}` : '#14b8a6',
  mono: name.charAt(0).toUpperCase(),
  ...o,
});

export const SERVICES: Service[] = [
  svc('netflix', 'Netflix', 'Entertainment', { icon: siNetflix, featured: true }),
  svc('prime-video', 'Prime Video', 'Entertainment', { color: '#00A8E1', mono: 'prime', aliases: ['Amazon Prime Video'], featured: true }),
  svc('jiohotstar', 'JioHotstar', 'Entertainment', { color: '#7B2FF7', mono: 'JH', aliases: ['Disney+ Hotstar', 'Hotstar', 'JioCinema'], featured: true }),
  svc('youtube-premium', 'YouTube Premium', 'Entertainment', { icon: siYoutube, aliases: ['YouTube'], featured: true }),
  svc('sonyliv', 'SonyLIV', 'Entertainment', { color: '#1B1B1B', mono: 'LIV', featured: true }),
  svc('zee5', 'ZEE5', 'Entertainment', { color: '#8230C6', mono: 'Z5', featured: true }),
  svc('apple-tv', 'Apple TV+', 'Entertainment', { icon: siAppletv, aliases: ['Apple TV'] }),
  svc('max', 'HBO Max', 'Entertainment', { icon: siHbomax, aliases: ['Max', 'HBO'] }),
  svc('paramount', 'Paramount+', 'Entertainment', { icon: siParamountplus }),
  svc('crunchyroll', 'Crunchyroll', 'Entertainment', { icon: siCrunchyroll }),
  svc('lionsgate', 'Lionsgate Play', 'Entertainment', { color: '#E50000', mono: 'LG' }),
  svc('sunnxt', 'Sun NXT', 'Entertainment', { color: '#F5821F', mono: 'SN' }),

  svc('spotify', 'Spotify', 'Music', { icon: siSpotify, featured: true }),
  svc('apple-music', 'Apple Music', 'Music', { icon: siApplemusic, featured: true }),
  svc('youtube-music', 'YouTube Music', 'Music', { icon: siYoutubemusic }),
  svc('tidal', 'Tidal', 'Music', { icon: siTidal }),
  svc('deezer', 'Deezer', 'Music', { icon: siDeezer }),
  svc('jiosaavn', 'JioSaavn', 'Music', { color: '#2BC5B4', mono: 'JS' }),
  svc('gaana', 'Gaana', 'Music', { color: '#E72C30', mono: 'G' }),
  svc('wynk', 'Wynk Music', 'Music', { color: '#1E5BFF', mono: 'W' }),
  svc('audible', 'Audible', 'Music', { icon: siAudible }),

  svc('icloud', 'iCloud+', 'Cloud', { icon: siIcloud, aliases: ['iCloud'], featured: true }),
  svc('google-one', 'Google One', 'Cloud', { color: '#4285F4', mono: 'G1', aliases: ['Google Drive'], featured: true }),
  svc('google-drive', 'Google Drive', 'Cloud', { icon: siGoogledrive }),
  svc('dropbox', 'Dropbox', 'Cloud', { icon: siDropbox }),
  svc('proton', 'Proton', 'Cloud', { icon: siProton }),

  svc('chatgpt', 'ChatGPT Plus', 'Productivity', { color: '#10A37F', mono: 'GPT', aliases: ['ChatGPT', 'OpenAI'], featured: true }),
  svc('claude', 'Claude', 'Productivity', { icon: siClaude, aliases: ['Anthropic'] }),
  svc('gemini', 'Gemini', 'Productivity', { icon: siGooglegemini, aliases: ['Google AI Pro'] }),
  svc('perplexity', 'Perplexity', 'Productivity', { icon: siPerplexity }),
  svc('notion', 'Notion', 'Productivity', { icon: siNotion }),
  svc('evernote', 'Evernote', 'Productivity', { icon: siEvernote }),
  svc('todoist', 'Todoist', 'Productivity', { icon: siTodoist }),
  svc('figma', 'Figma', 'Productivity', { icon: siFigma }),
  svc('grammarly', 'Grammarly', 'Productivity', { icon: siGrammarly }),
  svc('github', 'GitHub', 'Productivity', { icon: siGithub, aliases: ['Copilot'] }),
  svc('canva', 'Canva', 'Productivity', { color: '#00C4CC', mono: 'Ca' }),
  svc('microsoft-365', 'Microsoft 365', 'Productivity', { color: '#D83B01', mono: 'M365', aliases: ['Office 365', 'Microsoft Office'] }),
  svc('adobe', 'Adobe Creative Cloud', 'Productivity', { color: '#FA0F00', mono: 'Ai', aliases: ['Adobe', 'Photoshop'] }),
  svc('1password', '1Password', 'Utilities', { icon: si1password }),
  svc('bitwarden', 'Bitwarden', 'Utilities', { icon: siBitwarden }),
  svc('nordvpn', 'NordVPN', 'Utilities', { icon: siNordvpn }),
  svc('expressvpn', 'ExpressVPN', 'Utilities', { icon: siExpressvpn }),

  svc('amazon-prime', 'Amazon Prime', 'Shopping', { color: '#00A8E1', mono: 'a', aliases: ['Prime'], featured: true }),
  svc('flipkart-vip', 'Flipkart VIP', 'Shopping', { color: '#2874F0', mono: 'F', aliases: ['Flipkart Plus'] }),
  svc('swiggy-one', 'Swiggy One', 'Food', { icon: siSwiggy, aliases: ['Swiggy'] }),
  svc('zomato-gold', 'Zomato Gold', 'Food', { icon: siZomato, aliases: ['Zomato'] }),

  svc('playstation', 'PlayStation Plus', 'Gaming', { icon: siPlaystation, aliases: ['PS Plus'] }),
  svc('xbox', 'Xbox Game Pass', 'Gaming', { color: '#107C10', mono: 'X', aliases: ['Game Pass'] }),

  svc('headspace', 'Headspace', 'Health', { icon: siHeadspace }),
  svc('cultfit', 'Cult.fit', 'Health', { color: '#FF3F6C', mono: 'cult', aliases: ['Cultfit'] }),
  svc('duolingo', 'Duolingo', 'Learning', { icon: siDuolingo }),
  svc('medium', 'Medium', 'News', { icon: siMedium }),
  svc('substack', 'Substack', 'News', { icon: siSubstack }),
];

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

const TERMS = SERVICES.flatMap((s) => [s.name, s.key, ...s.aliases].map((t) => ({ term: norm(t), service: s })));

/** Find a service from whatever the user typed. Exact match wins, then the longest name contained in the text. */
export function findService(text: string | null | undefined): Service | undefined {
  const n = norm(text ?? '');
  if (n.length < 2) return undefined;
  const exact = TERMS.find((t) => t.term === n);
  if (exact) return exact.service;
  return TERMS.filter((t) => t.term.length >= 4 && n.includes(t.term)).sort((a, b) => b.term.length - a.term.length)[0]?.service;
}

/** Readable text colour (black or white) for a brand-coloured tile. */
export function inkOn(hex: string): string {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.6 ? '#111111' : '#ffffff';
}
