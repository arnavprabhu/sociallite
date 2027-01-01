import React from 'react';
import { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop, Svg } from 'react-native-svg';
import type { PlatformId } from '../types';

interface PlatformIconProps {
  platformId: PlatformId;
  size?: number;
  accent: string;
}

/**
 * High-craft vector brand icons tailored for dark and light iOS surfaces.
 * Uses crisp gradients, true proportions, and subtle edge definition so every
 * mark stays legible on both #FFFFFF and #1C1C1E cards.
 */
export function PlatformIcon({ platformId, size = 64 }: PlatformIconProps) {
  const common = { width: size, height: size, viewBox: '0 0 64 64' } as const;

  switch (platformId) {
    case 'instagram':
      return (
        <Svg {...common}>
          <Defs>
            <RadialGradient id="igGrad1" cx="26%" cy="98%" r="108%">
              <Stop offset="0%" stopColor="#FDF497" />
              <Stop offset="10%" stopColor="#FDF497" />
              <Stop offset="45%" stopColor="#FD5949" />
              <Stop offset="65%" stopColor="#D6249F" />
              <Stop offset="95%" stopColor="#285AEB" />
            </RadialGradient>
          </Defs>
          <Rect x="4" y="4" width="56" height="56" rx="15" fill="url(#igGrad1)" />
          <Rect
            x="14.5"
            y="14.5"
            width="35"
            height="35"
            rx="10.5"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.8"
          />
          <Circle
            cx="32"
            cy="32"
            r="8.8"
            fill="none"
            stroke="#FFFFFF"
            strokeWidth="3.8"
          />
          <Circle cx="42.4" cy="21.6" r="2.5" fill="#FFFFFF" />
        </Svg>
      );

    case 'youtube':
      return (
        <Svg {...common}>
          <Defs>
            <LinearGradient id="ytGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#FF2020" />
              <Stop offset="100%" stopColor="#D90000" />
            </LinearGradient>
          </Defs>
          <Rect x="4" y="4" width="56" height="56" rx="15" fill="url(#ytGrad)" />
          <Path
            d="M49.4 23.4 C48.9 21.6 47.5 20.2 45.7 19.7 C42.4 18.8 32 18.8 32 18.8 C32 18.8 21.6 18.8 18.3 19.7 C16.5 20.2 15.1 21.6 14.6 23.4 C13.7 26.7 13.7 32 13.7 32 C13.7 32 13.7 37.3 14.6 40.6 C15.1 42.4 16.5 43.8 18.3 44.3 C21.6 45.2 32 45.2 32 45.2 C32 45.2 42.4 45.2 45.7 44.3 C47.5 43.8 48.9 42.4 49.4 40.6 C50.3 37.3 50.3 32 50.3 32 C50.3 32 50.3 26.7 49.4 23.4 Z"
            fill="#FFFFFF"
            fillOpacity="0.16"
          />
          <Path
            d="M27.2 22.8 L43.4 32 L27.2 41.2 Z"
            fill="#FFFFFF"
          />
        </Svg>
      );

    case 'x':
      return (
        <Svg {...common}>
          <Defs>
            <LinearGradient id="xBg" x1="0%" y1="0%" x2="100%" y2="100%">
              <Stop offset="0%" stopColor="#171719" />
              <Stop offset="100%" stopColor="#050506" />
            </LinearGradient>
          </Defs>
          <Rect
            x="4"
            y="4"
            width="56"
            height="56"
            rx="15"
            fill="url(#xBg)"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.2"
          />
          <Path
            d="M35.2 29.4 L47.6 15 H44.6 L33.9 27.5 L25.3 15 H15.4 L28.4 33.9 L15.4 49 H18.4 L29.7 35.8 L38.7 49 H48.6 L35.2 29.4 Z M31.2 34.1 L29.9 32.2 L19.5 17.3 H24 L32.4 29.3 L33.7 31.2 L44.6 46.8 H40.1 L31.2 34.1 Z"
            fill="#FFFFFF"
          />
        </Svg>
      );

    case 'linkedin':
      return (
        <Svg {...common}>
          <Defs>
            <LinearGradient id="liGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop offset="0%" stopColor="#0A78E0" />
              <Stop offset="100%" stopColor="#0055A4" />
            </LinearGradient>
          </Defs>
          <Rect x="4" y="4" width="56" height="56" rx="15" fill="url(#liGrad)" />
          <Circle cx="20.2" cy="19.5" r="3.6" fill="#FFFFFF" />
          <Rect x="17" y="26.2" width="6.4" height="20.8" rx="1.2" fill="#FFFFFF" />
          <Path
            d="M28.2 26.2 H34.3 V29.1 H34.4 C35.3 27.4 37.5 25.6 40.8 25.6 C46.8 25.6 48.2 29.5 48.2 34.8 V47 H41.8 V36.2 C41.8 33.6 41.7 30.3 38.2 30.3 C34.6 30.3 34.1 33.1 34.1 36 V47 H28.2 V26.2 Z"
            fill="#FFFFFF"
          />
        </Svg>
      );
  }
}
