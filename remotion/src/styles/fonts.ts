import { loadFont as loadBeVietnamPro } from '@remotion/google-fonts/BeVietnamPro';
import { loadFont as loadCormorantGaramond } from '@remotion/google-fonts/CormorantGaramond';
import { loadFont as loadDancingScript } from '@remotion/google-fonts/DancingScript';
import { loadFont as loadMontserrat } from '@remotion/google-fonts/Montserrat';
import { loadFont as loadPlayfairDisplay } from '@remotion/google-fonts/PlayfairDisplay';

const beVietnam = loadBeVietnamPro('normal', {
  weights: ['300', '400', '500', '600', '700'],
  subsets: ['vietnamese', 'latin'],
});

const montserrat = loadMontserrat('normal', {
  weights: ['300', '500', '700', '800'],
  subsets: ['vietnamese', 'latin'],
});

const playfairItalic = loadPlayfairDisplay('italic', {
  weights: ['400', '600', '700'],
  subsets: ['vietnamese', 'latin'],
});

const cormorantItalic = loadCormorantGaramond('italic', {
  weights: ['400', '600', '700'],
  subsets: ['vietnamese', 'latin'],
});

const dancingScript = loadDancingScript('normal', {
  weights: ['500', '700'],
  subsets: ['vietnamese', 'latin'],
});

export const FONTS = {
  sans: beVietnam.fontFamily,
  geometric: montserrat.fontFamily,
  serifItalic: playfairItalic.fontFamily,
  editorialSerif: cormorantItalic.fontFamily,
  script: dancingScript.fontFamily,
} as const;
