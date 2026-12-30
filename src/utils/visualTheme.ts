import coverExecutiveStudy from '../assets/images/backdrop_executive_study_1798516081952.jpg';
import coverMidnightSkyline from '../assets/images/cover_midnight_skyline_1798482072926.jpg';
import backdropMidnightSkyline from '../assets/images/backdrop_midnight_skyline_1798482073026.jpg';
import coverWarmSanctuary from '../assets/images/cover_finance_sanctuary_1798389040695.jpg';
import backdropWarmSanctuary from '../assets/images/app_finance_backdrop_1798389041299.jpg';
import coverMistyPine from '../assets/images/cover_misty_pine_1798482074139.jpg';
import backdropMistyPine from '../assets/images/backdrop_misty_pine_1798482075518.jpg';
import coverObsidianSilk from '../assets/images/cover_obsidian_silk_1798482076021.jpg';
import backdropObsidianSilk from '../assets/images/backdrop_obsidian_silk_1798482077101.jpg';

export type ColorMode = 'dark' | 'light';

export type VisualThemePresetId =
  | 'midnight-desk'
  | 'executive-study'
  | 'midnight-skyline'
  | 'warm-sanctuary'
  | 'obsidian-silk'
  | 'misty-pine';

export interface VisualThemePreset {
  id: VisualThemePresetId;
  nameTh: string;
  nameEn: string;
  subtitleTh: string;
  subtitleEn: string;
  coverUrl: string;
  backdropUrl: string;
  coverAltTh: string;
  coverAltEn: string;
}

export interface VisualThemeConfig {
  colorMode: ColorMode;
  presetId: VisualThemePresetId;
  customCoverImage: string | null;
  customBackdropImage: string | null;
  updatedAt: string;
}

export interface ResolvedVisualTheme {
  colorMode: ColorMode;
  preset: VisualThemePreset;
  coverUrl: string;
  backdropUrl: string;
  coverAltTh: string;
  coverAltEn: string;
  isCustomCover: boolean;
  isCustomBackdrop: boolean;
}

export interface ThemeSaveResult {
  ok: boolean;
  config: VisualThemeConfig;
  quotaExceeded?: boolean;
}

export const APP_LOGO_URL = './assets/aistudio/1798647570826_d222818b.png';
export const MIDNIGHT_DESK_BACKDROP_URL =
  './assets/aistudio/file_0000000054dc7207be9c0c3c015171a5_997fd409.png';

export const DEFAULT_COLOR_MODE: ColorMode = 'dark';
export const DEFAULT_VISUAL_THEME_ID: VisualThemePresetId = 'midnight-desk';

const VISUAL_THEME_STORAGE_KEY = 'headroom_visual_theme_v1';

export const VISUAL_THEME_PRESETS: VisualThemePreset[] = [
  {
    id: 'midnight-desk',
    nameTh: 'โต๊ะทำงานยามดึกและวิวเมืองฝนตก',
    nameEn: 'Midnight Desk Sanctuary',
    subtitleTh: 'ภาพโต๊ะทำงานส่วนตัวคู่กระจก Liquid Glass โทนมืด',
    subtitleEn: 'Late-night developer desk & rainy city skyline',
    coverUrl: MIDNIGHT_DESK_BACKDROP_URL,
    backdropUrl: MIDNIGHT_DESK_BACKDROP_URL,
    coverAltTh: 'โต๊ะทำงานกลางคืนริมหน้าต่างมองเห็นวิวเมืองยามฝนตกพร้อมแสงไฟโทนสงบ',
    coverAltEn: 'Late-night developer desk beside a rainy city window with soft monitor glow',
  },
  {
    id: 'executive-study',
    nameTh: 'ห้องวางแผนการเงินยามค่ำคืน',
    nameEn: 'Executive Lounge',
    subtitleTh: 'ห้องรับรองโทนมืดและวิวย่านธุรกิจยามเย็น',
    subtitleEn: 'Private wealth lounge & financial skyline',
    coverUrl: coverExecutiveStudy,
    backdropUrl: backdropMidnightSkyline,
    coverAltTh: 'ห้องรับรองวางแผนการเงินโทนมืดพร้อมกระจกสูงมองเห็นวิวย่านธุรกิจยามค่ำคืน',
    coverAltEn: 'Dark minimalist private wealth lounge with floor-to-ceiling windows overlooking glowing financial district towers',
  },
  {
    id: 'midnight-skyline',
    nameTh: 'ย่านการเงินยามค่ำคืน',
    nameEn: 'Financial District',
    subtitleTh: 'วิวตึกสูงและโบเก้ไฟสีอำพันนุ่มนวล',
    subtitleEn: 'High-rise skyline & warm amber bokeh',
    coverUrl: coverMidnightSkyline,
    backdropUrl: backdropMidnightSkyline,
    coverAltTh: 'วิวเมืองย่านการเงินยามค่ำคืนผ่านกระจกห้องรับรองโทนมืดพร้อมแสงไฟโบเก้อุ่นนุ่มนวล',
    coverAltEn: 'Quiet dark high-rise lounge overlooking a modern city skyline with soft warm night lights',
  },
  {
    id: 'warm-sanctuary',
    nameTh: 'โต๊ะบัญชีมินิมอล',
    nameEn: 'Ledger Sanctuary',
    subtitleTh: 'โต๊ะวางแผนโทนมืด สมุดบัญชี และกระจกรมควัน',
    subtitleEn: 'Minimalist finance desk & ivory ledger',
    coverUrl: coverWarmSanctuary,
    backdropUrl: backdropWarmSanctuary,
    coverAltTh: 'โต๊ะวางแผนการเงินส่วนบุคคลโทนมืดหรู พร้อมสมุดบัญชีสีครีมงาช้างและฉากกระจกรมควัน',
    coverAltEn: 'Dark minimalist personal finance desk with warm ivory ledger notebook and smoked glass shelving',
  },
  {
    id: 'obsidian-silk',
    nameTh: 'หินเข้มและแสงทองอุ่น',
    nameEn: 'Obsidian Vault',
    subtitleTh: 'พื้นผิวเรียบหรู ไม่แย่งสายตาตัวเลข',
    subtitleEn: 'Matte obsidian curves & champagne light',
    coverUrl: coverObsidianSilk,
    backdropUrl: backdropObsidianSilk,
    coverAltTh: 'พื้นผิวหินสีเข้มและผืนผ้าชาร์โคลเรียบหรูตัดแสงเงาทองอุ่น',
    coverAltEn: 'Sculptural matte dark obsidian stone and charcoal silk folds with warm champagne rim light',
  },
  {
    id: 'misty-pine',
    nameTh: 'ธรรมชาติสงบยามเย็น',
    nameEn: 'Quiet Retreat',
    subtitleTh: 'ป่าสนในหมอกโทนเขียวเข้ม-เทาสบายตา',
    subtitleEn: 'Quiet alpine pines in twilight mist',
    coverUrl: coverMistyPine,
    backdropUrl: backdropMistyPine,
    coverAltTh: 'หุบเขาป่าสนและสายหมอกยามเย็นโทนเข้มสงบสบายตา',
    coverAltEn: 'Misty dark pine forest and mountain ridge at calm blue hour twilight',
  },
];

function isValidPresetId(value: unknown): value is VisualThemePresetId {
  return (
    typeof value === 'string' &&
    VISUAL_THEME_PRESETS.some((preset) => preset.id === value)
  );
}

function isValidColorMode(value: unknown): value is ColorMode {
  return value === 'dark' || value === 'light';
}

function isValidImageDataUrl(value: unknown): value is string {
  return typeof value === 'string' && value.startsWith('data:image/') && value.length > 32;
}

export function applyColorModeToDocument(mode: ColorMode): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.dataset.theme = mode;
  root.style.colorScheme = mode;
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  if (themeMeta) {
    themeMeta.setAttribute('content', mode === 'light' ? '#EDF5FF' : '#09090A');
  }
}

export function getVisualThemePreset(presetId: VisualThemePresetId): VisualThemePreset {
  return (
    VISUAL_THEME_PRESETS.find((preset) => preset.id === presetId) ??
    VISUAL_THEME_PRESETS[0]
  );
}

export function createDefaultVisualThemeConfig(): VisualThemeConfig {
  return {
    colorMode: DEFAULT_COLOR_MODE,
    presetId: DEFAULT_VISUAL_THEME_ID,
    customCoverImage: null,
    customBackdropImage: null,
    updatedAt: new Date().toISOString(),
  };
}

export function loadVisualThemeConfig(): VisualThemeConfig {
  try {
    const raw = window.localStorage.getItem(VISUAL_THEME_STORAGE_KEY);
    if (!raw) {
      return createDefaultVisualThemeConfig();
    }
    const parsed = JSON.parse(raw) as Partial<VisualThemeConfig>;
    return {
      colorMode: isValidColorMode(parsed.colorMode)
        ? parsed.colorMode
        : DEFAULT_COLOR_MODE,
      presetId: isValidPresetId(parsed.presetId)
        ? parsed.presetId
        : DEFAULT_VISUAL_THEME_ID,
      customCoverImage: isValidImageDataUrl(parsed.customCoverImage)
        ? parsed.customCoverImage
        : null,
      customBackdropImage: isValidImageDataUrl(parsed.customBackdropImage)
        ? parsed.customBackdropImage
        : null,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return createDefaultVisualThemeConfig();
  }
}

export function saveVisualThemeConfig(config: VisualThemeConfig): ThemeSaveResult {
  try {
    window.localStorage.setItem(VISUAL_THEME_STORAGE_KEY, JSON.stringify(config));
    return { ok: true, config };
  } catch (err) {
    const isQuota =
      err instanceof DOMException &&
      (err.name === 'QuotaExceededError' ||
        err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        err.code === 22);
    return { ok: false, config, quotaExceeded: isQuota };
  }
}

export function resolveVisualTheme(config: VisualThemeConfig): ResolvedVisualTheme {
  const preset = getVisualThemePreset(config.presetId);
  const isCustomCover = Boolean(config.customCoverImage);
  const isCustomBackdrop = Boolean(config.customBackdropImage);

  return {
    colorMode: config.colorMode,
    preset,
    coverUrl: config.customCoverImage ?? preset.coverUrl,
    backdropUrl: config.customBackdropImage ?? preset.backdropUrl,
    coverAltTh: isCustomCover ? 'ภาพหน้าปกส่วนตัวที่คุณเลือก' : preset.coverAltTh,
    coverAltEn: isCustomCover ? 'Custom personal cover photograph' : preset.coverAltEn,
    isCustomCover,
    isCustomBackdrop,
  };
}
