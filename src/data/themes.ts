import React from 'react';
import {
  BroadcastThemeConfig,
  BroadcastThemePresetId,
} from '../types/broadcast';

export interface ThemePresetDefinition {
  id: Exclude<BroadcastThemePresetId, 'custom'>;
  name: string;
  subtitle: string;
  config: BroadcastThemeConfig;
}

export const BROADCAST_THEME_PRESETS: ThemePresetDefinition[] = [
  {
    id: 'afrique',
    name: 'Afrique / CAN',
    subtitle: 'Émeraude, Or solaire & Kente',
    config: {
      presetId: 'afrique',
      primaryColor: '#064E3B',
      accentColor: '#F59E0B',
      liveColor: '#DC2626',
      surfaceColor: '#0F172A',
      surfaceOpacity: 95,
      pattern: 'bogolan',
      cornerStyle: 'broadcast',
      showRibbon: true,
    },
  },
  {
    id: 'champions',
    name: 'Nuit Européenne',
    subtitle: 'Bleu royal, Cyan & Carbone',
    config: {
      presetId: 'champions',
      primaryColor: '#1E3A8A',
      accentColor: '#38BDF8',
      liveColor: '#E11D48',
      surfaceColor: '#090F26',
      surfaceOpacity: 95,
      pattern: 'carbon',
      cornerStyle: 'broadcast',
      showRibbon: true,
    },
  },
  {
    id: 'classique',
    name: 'TV Sport Classique',
    subtitle: 'Noir carbone, Rouge antenne & Blanc',
    config: {
      presetId: 'classique',
      primaryColor: '#18181B',
      accentColor: '#FACC15',
      liveColor: '#DC2626',
      surfaceColor: '#09090B',
      surfaceOpacity: 96,
      pattern: 'none',
      cornerStyle: 'sharp',
      showRibbon: true,
    },
  },
  {
    id: 'premier',
    name: 'Nuit Électrique',
    subtitle: 'Violet profond, Émeraude & Rose',
    config: {
      presetId: 'premier',
      primaryColor: '#3B0764',
      accentColor: '#34D399',
      liveColor: '#EC4899',
      surfaceColor: '#120824',
      surfaceOpacity: 95,
      pattern: 'carbon',
      cornerStyle: 'rounded',
      showRibbon: true,
    },
  },
  {
    id: 'prestige',
    name: 'Or & Noir Prestige',
    subtitle: 'Noir mat & Or métallique',
    config: {
      presetId: 'prestige',
      primaryColor: '#1C1917',
      accentColor: '#D97706',
      liveColor: '#B91C1C',
      surfaceColor: '#0C0A09',
      surfaceOpacity: 96,
      pattern: 'none',
      cornerStyle: 'broadcast',
      showRibbon: true,
    },
  },
];

export const DEFAULT_BROADCAST_THEME: BroadcastThemeConfig =
  BROADCAST_THEME_PRESETS[0].config;

function hexToRgba(hex: string, alpha: number): string {
  const clean = (hex || '#0F172A').replace('#', '').trim();
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `rgba(15, 23, 42, ${alpha})`;
  }
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function getThemeSurfaceRgba(
  theme: BroadcastThemeConfig,
  extraAlphaFactor = 1
): string {
  const base = Math.max(0.55, Math.min(1, (theme.surfaceOpacity ?? 95) / 100));
  return hexToRgba(theme.surfaceColor, Number((base * extraAlphaFactor).toFixed(3)));
}

export function getThemePatternClass(theme: BroadcastThemeConfig): string {
  if (theme.pattern === 'bogolan') return 'pattern-bogolan';
  if (theme.pattern === 'carbon') return 'pattern-carbon';
  return '';
}

export function getThemeRadiusPx(theme: BroadcastThemeConfig): string {
  if (theme.cornerStyle === 'sharp') return '2px';
  if (theme.cornerStyle === 'rounded') return '14px';
  return '8px';
}

export function getThemeCssVariables(
  theme: BroadcastThemeConfig
): React.CSSProperties {
  const safe = theme || DEFAULT_BROADCAST_THEME;
  const surfaceRgba = getThemeSurfaceRgba(safe);
  const surfaceSoft = getThemeSurfaceRgba(safe, 0.9);
  const ribbonGradient =
    safe.presetId === 'afrique'
      ? 'repeating-linear-gradient(90deg, #064e3b 0px, #064e3b 18px, #f59e0b 18px, #f59e0b 26px, #dc2626 26px, #dc2626 38px, #0f172a 38px, #0f172a 42px, #f59e0b 42px, #f59e0b 48px)'
      : `linear-gradient(90deg, ${safe.primaryColor} 0%, ${safe.accentColor} 48%, ${safe.liveColor} 82%, ${safe.primaryColor} 100%)`;

  return {
    '--bf-primary': safe.primaryColor,
    '--bf-accent': safe.accentColor,
    '--bf-live': safe.liveColor,
    '--bf-surface': surfaceRgba,
    '--bf-surface-soft': surfaceSoft,
    '--bf-surface-solid': safe.surfaceColor,
    '--bf-radius': getThemeRadiusPx(safe),
    '--bf-ribbon': ribbonGradient,
  } as React.CSSProperties;
}
