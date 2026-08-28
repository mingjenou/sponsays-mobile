import type { ViewStyle } from 'react-native';

export const shadows: Record<'card' | 'button', ViewStyle> = {
  card: {
    shadowColor: '#1F1F23',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 1,
  },
  button: {
    shadowColor: '#FF6B57',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 5,
    elevation: 2,
  },
};
