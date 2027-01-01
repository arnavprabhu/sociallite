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
    default:
      return null;
  }
}
