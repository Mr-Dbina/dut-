// Pill button used for single-choice options in onboarding and sign-in.
import { Pressable, StyleSheet, type PressableProps } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';
import { readableOn } from '@/lib/color';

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
