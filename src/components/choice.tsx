// Pill button used for single-choice options in onboarding and sign-in.
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

// Pick black or white text from the fill's relative luminance (WCAG threshold).
function readableOn(hex: string): string | null {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) return null;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.179 ? '#000000' : '#ffffff';
}

export function Choice({
  label,
  selected = false,
  color,
  ...rest
}: PressableProps & { label: string; selected?: boolean; color?: string }) {
  const theme = useTheme();
  const active = color ?? theme.text;
  const selectedText = (color && readableOn(color)) || theme.background;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!rest.disabled }}
      style={({ pressed }) => [
        styles.base,
        { borderColor: selected ? active : theme.backgroundSelected, backgroundColor: selected ? active : theme.backgroundElement },
        (pressed || rest.disabled) && { opacity: 0.6 },
      ]}
      {...rest}>
      <ThemedText style={{ color: selected ? selectedText : theme.text }}>{label}</ThemedText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.two,
    alignSelf: 'flex-start',
  },
});
