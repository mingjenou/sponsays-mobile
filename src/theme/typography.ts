import type { TextStyle } from 'react-native';

export const fontFamilies = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extrabold: 'Inter_800ExtraBold',
} as const;

type TypeScale = Record<
  | 'display'
  | 'heading1'
  | 'heading2'
  | 'recommendationTitle'
  | 'body'
  | 'bodyStrong'
  | 'bodySmall'
  | 'caption'
  | 'providerAttribution'
  | 'eyebrow'
  | 'button',
  TextStyle
>;

export const typography: TypeScale = {
  display: { fontFamily: fontFamilies.extrabold, fontSize: 30, lineHeight: 36, fontWeight: '800', letterSpacing: -0.8 },
  heading1: { fontFamily: fontFamilies.extrabold, fontSize: 27, lineHeight: 33, fontWeight: '800', letterSpacing: -0.5 },
  heading2: { fontFamily: fontFamilies.bold, fontSize: 20, lineHeight: 26, fontWeight: '700', letterSpacing: -0.2 },
  recommendationTitle: { fontFamily: fontFamilies.extrabold, fontSize: 25, lineHeight: 30, fontWeight: '800', letterSpacing: -0.4 },
  body: { fontFamily: fontFamilies.regular, fontSize: 16, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontFamily: fontFamilies.semibold, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  bodySmall: { fontFamily: fontFamilies.regular, fontSize: 14, lineHeight: 20, fontWeight: '400' },
  caption: { fontFamily: fontFamilies.semibold, fontSize: 13, lineHeight: 17, fontWeight: '600' },
  providerAttribution: { fontFamily: fontFamilies.regular, fontSize: 12, lineHeight: 16, fontWeight: '400', fontStyle: 'normal' },
  eyebrow: { fontFamily: fontFamilies.bold, fontSize: 12, lineHeight: 16, fontWeight: '700', letterSpacing: 1.2, textTransform: 'uppercase' },
  button: { fontFamily: fontFamilies.bold, fontSize: 16, lineHeight: 20, fontWeight: '700', letterSpacing: 0.1 },
};
