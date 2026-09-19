import type { ViewStyle } from 'react-native';

export const shadows: Record<'card' | 'button', ViewStyle> = {
  card: {
    shadowColor: '#1F2937',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 1,
  },
  button: {
    shadowColor: '#FFB38A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 2,
  },
};
