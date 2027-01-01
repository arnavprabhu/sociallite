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
    case 'facebook':
      return (
        <Svg {...common}>
          <Circle cx="32" cy="32" r="28" fill={accent} />
          <Path d="M37 53 V35 H45 L47 27 H37 V23 C37 20 39 19 42 19 H47 V11 H39 C31 11 29 17 29 24 V27 H23 V35 H29 V53 Z" fill="#FFFFFF" />
        </Svg>
      );
    case 'linkedin':
      return (
        <Svg {...common}>
          <Rect x="5" y="5" width="54" height="54" rx="12" fill={accent} />
          <Circle cx="19" cy="18" r="4" fill="#FFFFFF" />
          <Rect x="15" y="27" width="8" height="23" rx="1" fill="#FFFFFF" />
          <Path d="M29 27 H36 V31 C39 27 43 26 47 28 C51 30 52 35 52 40 V50 H44 V40 C44 36 42 34 39 34 C36 34 34 37 34 41 V50 H29 Z" fill="#FFFFFF" />
        </Svg>
      );
    case 'snapchat':
      return (
        <Svg {...common}>
          <Rect x="5" y="5" width="54" height="54" rx="15" fill="#FFFC00" />
          <Path d="M32 12 C25 12 22 18 23 25 L18 29 C15 31 17 34 21 35 L24 36 C23 40 25 43 29 43 L31 47 C32 50 35 50 36 47 L39 43 C43 43 45 40 44 36 L47 35 C51 34 53 31 50 29 L45 25 C46 18 39 12 32 12 Z" fill="#FFFFFF" />
          <Circle cx="28" cy="25" r="1.8" fill="#FFFC00" />
          <Circle cx="37" cy="25" r="1.8" fill="#FFFC00" />
        </Svg>
      );
    case 'reddit':
      return (
        <Svg {...common}>
          <Circle cx="32" cy="32" r="28" fill={accent} />
          <Path d="M32 17 L39 10 L46 12" fill="none" stroke="#FFFFFF" strokeWidth="3" strokeLinecap="round" />
          <Circle cx="47" cy="12" r="3" fill="#FFFFFF" />
          <Circle cx="32" cy="36" r="16" fill="#FFFFFF" />
          <Circle cx="25" cy="34" r="3" fill={accent} />
          <Circle cx="39" cy="34" r="3" fill={accent} />
          <Path d="M24 42 C28 47 36 47 40 42" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" />
          <Circle cx="15" cy="34" r="4" fill="#FFFFFF" />
          <Circle cx="49" cy="34" r="4" fill="#FFFFFF" />
        </Svg>
      );
  }
}
