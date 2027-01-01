import React from 'react';
import { Circle, Path, Rect, Svg } from 'react-native-svg';
import type { PlatformId } from '../types';

interface PlatformIconProps {
  platformId: PlatformId;
  size?: number;
  accent: string;
}

/** Small, dependency-free brand marks; no remote images or credentials. */
export function PlatformIcon({ platformId, size = 64, accent }: PlatformIconProps) {
  const common = { width: size, height: size, viewBox: '0 0 64 64' } as const;

  switch (platformId) {
    case 'instagram':
      return (
        <Svg {...common}>
          <Rect x="7" y="7" width="50" height="50" rx="15" fill="none" stroke={accent} strokeWidth="4" />
          <Circle cx="32" cy="32" r="12" fill="none" stroke={accent} strokeWidth="4" />
          <Circle cx="46" cy="18" r="3.5" fill={accent} />
        </Svg>
      );
    case 'youtube':
      return (
        <Svg {...common}>
          <Rect x="5" y="12" width="54" height="40" rx="12" fill={accent} />
          <Path d="M27 22 L45 32 L27 42 Z" fill="#FFFFFF" />
        </Svg>
      );
    case 'x':
      return (
        <Svg {...common}>
          <Rect x="5" y="5" width="54" height="54" rx="15" fill="#000000" />
          <Path d="M17 15 L47 49 M47 15 L17 49" stroke="#FFFFFF" strokeWidth="6" strokeLinecap="round" />
        </Svg>
      );
    case 'tiktok':
      return (
        <Svg {...common}>
          <Rect x="5" y="5" width="54" height="54" rx="15" fill="#010101" />
          <Path d="M35 13 V38 C35 46 29 51 22 48 C15 45 14 37 20 32 C25 28 32 29 36 33 V25 C31 28 25 26 23 22 C20 17 23 11 29 10 H35 Z" fill="#25F4EE" />
          <Path d="M38 15 V36 C38 43 33 47 27 45" fill="none" stroke="#FE2C55" strokeWidth="3" strokeLinecap="round" />
        </Svg>
      );
    default:
      return null;
  }
}
