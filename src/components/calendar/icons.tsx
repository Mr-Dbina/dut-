// Vector-free icons drawn with Views, since the project ships no icon font.
// Crisp at any density, no dependency, same stroke weight on iOS and Android.
import { StyleSheet, Text, View } from 'react-native';

type IconProps = { color?: string; size?: number };

export function PlusIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const stroke = 2;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size, height: stroke, borderRadius: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', width: stroke, height: size, borderRadius: stroke, backgroundColor: color }} />
    </View>
  );
}

export function SearchIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const d = Math.round(size * 0.68);
  const handle = Math.round(size * 0.42);
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: d, height: d, borderRadius: d, borderWidth: 2, borderColor: color }} />
      <View
        style={{
          position: 'absolute',
          right: 0,
          bottom: Math.round(size * 0.08),
          width: handle,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

// Three lines: the Apple "view mode" glyph.
export function ViewModeIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const bar = 2;
  return (
    <View style={{ width: size, height: size, justifyContent: 'space-between' }}>
      <View style={{ width: size, height: bar, borderRadius: bar, backgroundColor: color }} />
      <View style={{ width: size, height: bar, borderRadius: bar, backgroundColor: color }} />
      <View style={{ width: size * 0.66, height: bar, borderRadius: bar, backgroundColor: color }} />
    </View>
  );
}

// Three stacked plates: the Layers / Calendars glyph.
export function LayersIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const bar = 3;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', gap: Math.round(size * 0.12) }}>
      <View style={{ width: size, height: bar, borderRadius: bar, backgroundColor: color }} />
      <View style={{ width: size * 0.78, height: bar, borderRadius: bar, backgroundColor: color }} />
      <View style={{ width: size * 0.52, height: bar, borderRadius: bar, backgroundColor: color }} />
    </View>
  );
}

// Circle with two hands: the Upcoming glyph.
export function ClockIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const hand = Math.round(size * 0.32);
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: size, height: size, borderRadius: size, borderWidth: 2, borderColor: color }} />
      <View style={{ position: 'absolute', width: 2, height: hand, borderRadius: 1, backgroundColor: color, bottom: size / 2, left: size / 2 - 1 }} />
      <View
        style={{
          position: 'absolute',
          width: hand * 0.8,
          height: 2,
          borderRadius: 1,
          backgroundColor: color,
          left: size / 2,
          top: size / 2 - 1,
        }}
      />
    </View>
  );
}

const GLYPHS = {
  check: '\u2713',
  close: '\u00d7',
  left: '\u2039',
  right: '\u203A',
  down: '\u2304',
} as const;

export type GlyphName = keyof typeof GLYPHS;

// Glyph icons (check, close, chevrons) render best as text on both platforms.
export function Glyph({
  name,
  color = '#FFFFFF',
  size = 20,
  bold = false,
  style,
}: IconProps & { name: GlyphName; bold?: boolean; style?: object }) {
  return (
    <Text
      allowFontScaling={false}
      style={[
        styles.glyph,
        { color, fontSize: size, lineHeight: Math.round(size * 1.15), fontWeight: bold ? '700' : '400' },
        style,
      ]}>
      {GLYPHS[name]}
    </Text>
  );
}

const styles = StyleSheet.create({
  glyph: { textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
});
