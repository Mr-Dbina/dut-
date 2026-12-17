// Vector-free icons drawn with Views, since the project ships no icon font.
// Crisp at any density, no dependency, same stroke weight on iOS and Android.
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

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

export type ChevronDirection = 'left' | 'right' | 'up' | 'down';

// Drawn chevron: two crisp borders on a square, rotated 45deg and optically centered.
// Sized/centered identically on iOS and Android, unlike text arrow glyphs.
export function ChevronIcon({
  direction = 'left',
  color = '#FFFFFF',
  size = 18,
  stroke = 2,
  style,
}: IconProps & { direction?: ChevronDirection; stroke?: number; style?: StyleProp<ViewStyle> }) {
  const side = Math.max(5, Math.round(size * 0.42));
  const nudge = Math.round(size * 0.08);
  const borders =
    direction === 'left'
      ? { borderLeftWidth: stroke, borderBottomWidth: stroke }
      : direction === 'right'
        ? { borderTopWidth: stroke, borderRightWidth: stroke }
        : direction === 'down'
          ? { borderRightWidth: stroke, borderBottomWidth: stroke }
          : { borderLeftWidth: stroke, borderTopWidth: stroke };
  const offset =
    direction === 'left'
      ? { translateX: nudge }
      : direction === 'right'
        ? { translateX: -nudge }
        : direction === 'down'
          ? { translateY: -nudge }
          : { translateY: nudge };
  return (
    <View style={[{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }, style]}>
      <View
        style={[
          { width: side, height: side, borderColor: color },
          borders,
          { transform: [offset, { rotate: '45deg' }] },
        ]}
      />
    </View>
  );
}

// Mini wireframe preview of a calendar view mode, shown in the view-switcher popover.
export function ModeWireframe({ mode, color = '#FFFFFF', size = 18 }: IconProps & { mode: 'list' | 'compact' | 'stacked' | 'details' }) {
  const bar = 2;
  if (mode === 'compact' || mode === 'stacked') {
    const cols = 3;
    const rows = 3;
    const cell = (size - 2) / cols;
    return (
      <View style={{ width: size, height: size, flexDirection: 'row', flexWrap: 'wrap', alignContent: 'space-between' }}>
        {Array.from({ length: cols * rows }, (_, i) => (
          <View
            key={i}
            style={{
              width: mode === 'stacked' ? (size - 2) / 2 : cell - 1,
              height: mode === 'stacked' ? 5 : cell - 2,
              borderRadius: 2,
              marginRight: 1,
              marginBottom: 1,
              borderWidth: mode === 'stacked' ? 1 : 0,
              borderColor: color,
              backgroundColor: mode === 'compact' ? color : 'transparent',
            }}
          />
        ))}
      </View>
    );
  }
  return (
    <View style={{ width: size, height: size, justifyContent: 'space-between', paddingVertical: 1 }}>
      {[0, 1, 2].map((i) => (
        <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
          <View style={{ width: bar, height: bar, borderRadius: 1, backgroundColor: color }} />
          {mode === 'details' ? (
            <View style={{ width: size - bar - 2, height: 4, borderRadius: 2, borderWidth: 1, borderColor: color }} />
          ) : (
            <View style={{ flex: 1, height: bar, borderRadius: 1, backgroundColor: color }} />
          )}
        </View>
      ))}
    </View>
  );
}

const GLYPHS = {
  check: '\u2713',
  close: '\u00d7',
} as const;

export type GlyphName = keyof typeof GLYPHS | ChevronDirection;

// Check and close stay as text glyphs; chevrons render as drawn vector strokes.
export function Glyph({
  name,
  color = '#FFFFFF',
  size = 20,
  bold = false,
  style,
}: IconProps & { name: GlyphName; bold?: boolean; style?: StyleProp<ViewStyle> }) {
  if (name === 'left' || name === 'right' || name === 'up' || name === 'down') {
    return <ChevronIcon direction={name} color={color} size={size} stroke={bold ? 2.5 : 2} style={style} />;
  }
  return (
    <Text
      allowFontScaling={false}
      style={[
        styles.glyph,
        { color, fontSize: size, lineHeight: Math.round(size * 1.15), fontWeight: bold ? '700' : '400' },
        style as StyleProp<TextStyle>,
      ]}>
      {GLYPHS[name]}
    </Text>
  );
}

const styles = StyleSheet.create({
  glyph: { textAlign: 'center', includeFontPadding: false, textAlignVertical: 'center' },
});
