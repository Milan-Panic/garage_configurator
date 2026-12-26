import { loadFont as loadCaveat } from '@remotion/google-fonts/Caveat'
import { loadFont as loadSans } from '@remotion/google-fonts/SofiaSans'
import { loadFont as loadCondensed } from '@remotion/google-fonts/SofiaSansCondensed'

const subsets = ['latin', 'latin-ext']
export const HAND = loadCaveat('normal', { weights: ['600'], subsets }).fontFamily
export const SANS = loadSans('normal', { weights: ['400', '500', '700'], subsets }).fontFamily
export const CONDENSED = loadCondensed('normal', { weights: ['700'], subsets }).fontFamily
