import { useEffect, useState } from 'react';
import { continueRender, delayRender, staticFile } from 'remotion';

export const LOCAL_FONTS = {
  serif: 'EditorialCormorant',
  serifItalic: 'EditorialCormorantItalic',
  heroItalic: 'EditorialPlayfairItalic',
  sansLight: 'EditorialBeVietnamLight',
  sansMedium: 'EditorialBeVietnamMedium',
} as const;

let fontsLoadedPromise: Promise<void> | null = null;

async function loadAllLocalFonts(): Promise<void> {
  const specs: Array<{ family: string; file: string; style?: string; weight?: string }> = [
    { family: LOCAL_FONTS.serif, file: 'fonts/CormorantGaramond-Variable.ttf', style: 'normal', weight: '300 700' },
    { family: LOCAL_FONTS.serifItalic, file: 'fonts/CormorantGaramond-Italic-Variable.ttf', style: 'italic', weight: '300 700' },
    { family: LOCAL_FONTS.heroItalic, file: 'fonts/PlayfairDisplay-Italic-Variable.ttf', style: 'italic', weight: '400 800' },
    { family: LOCAL_FONTS.sansLight, file: 'fonts/BeVietnamPro-Light.ttf', style: 'normal', weight: '300' },
    { family: LOCAL_FONTS.sansMedium, file: 'fonts/BeVietnamPro-Medium.ttf', style: 'normal', weight: '500' },
  ];

  await Promise.all(
    specs.map(async (s) => {
      const face = new FontFace(s.family, `url(${staticFile(s.file)}) format('truetype')`, {
        style: s.style ?? 'normal',
        weight: s.weight ?? '400',
      });
      const loaded = await face.load();
      document.fonts.add(loaded);
    })
  );

  await document.fonts.ready;
}

/**
 * Blocks Remotion frame 0 until all local Vietnamese TTF fonts are 100% loaded
 * via FontFace + document.fonts.ready (never falls back to system fonts).
 */
export function useLocalEditorialFonts(): boolean {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const handle = delayRender('Loading local Vietnamese editorial fonts');
    if (!fontsLoadedPromise) {
      fontsLoadedPromise = loadAllLocalFonts();
    }
    fontsLoadedPromise
      .then(() => {
        setReady(true);
        continueRender(handle);
      })
      .catch((err) => {
        console.error('Failed to load local fonts:', err);
        continueRender(handle);
      });
  }, []);

  return ready;
}
