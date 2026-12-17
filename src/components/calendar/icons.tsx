// Vector-free icons drawn with Views, since the project ships no icon font.
// Crisp at any density, no dependency, same stroke weight on iOS and Android.
import type { ReactNode } from 'react';
import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';

import type { ViewMode } from '@/lib/calendar-view';

type IconProps = { color?: string; size?: number };

export function PlusIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const stroke = 1.75;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size, height: stroke, borderRadius: stroke, backgroundColor: color }} />
      <View style={{ position: 'absolute', width: stroke, height: size, borderRadius: stroke, backgroundColor: color }} />
    </View>
  );
}

export function SearchIcon({ color = '#FFFFFF', size = 18 }: IconProps) {
  const ring = size * 0.82;
  const handle = size * 0.11;
  // The handle runs at 45deg from the ring's edge to the bottom-right corner.
  const start = ring / 2 + (ring / 2 - 1) * Math.SQRT1_2;
  const end = size - handle / 2;
  const length = (end - start) * Math.SQRT2 + handle;
  const middle = (start + end) / 2;
  return (
    <View style={{ width: size, height: size }}>
      <View style={{ width: ring, height: ring, borderRadius: ring, borderWidth: 1.75, borderColor: color }} />
      <View
        style={{
          position: 'absolute',
          left: middle - length / 2,
          top: middle - handle / 2,
          width: length,
          height: handle,
          borderRadius: handle,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

// One glyph per calendar view, in the header pill and in the view menu.
export function ViewModeIcon({ mode, color = '#FFFFFF', size = 20 }: IconProps & { mode: ViewMode }) {
  const stroke = 1.5;
  const line = { height: stroke, borderRadius: stroke, backgroundColor: color };
  const box = { height: Math.round(size * 0.38), borderWidth: stroke, borderColor: color };
  let glyph: ReactNode;
  if (mode === 'compact') {
    // Capsule split into four cells.
    glyph = (
      <View style={[box, { width: size, borderRadius: size, flexDirection: 'row', justifyContent: 'space-evenly' }]}>
        {[0, 1, 2].map((i) => (
          <View key={i} style={{ width: stroke, backgroundColor: color }} />
        ))}
      </View>
    );
  } else if (mode === 'stacked') {
    // Two capsules.
    glyph = (
      <>
        <View style={[box, { width: size, borderRadius: size }]} />
        <View style={[box, { width: size, borderRadius: size }]} />
      </>
    );
  } else if (mode === 'details') {
    // Two cards, each with a line of text.
    glyph = (
      <>
        {[0.6, 0.3].map((text) => (
          <View key={text} style={[box, { width: size * 0.95, borderRadius: 2, paddingLeft: 2, justifyContent: 'center' }]}>
            <View style={[line, { width: size * text }]} />
          </View>
        ))}
      </>
    );
  } else {
    // Month box above two bulleted lines.
    glyph = (
      <>
        <View style={[box, { width: size * 0.8, borderRadius: 2 }]} />
        {[0, 1].map((i) => (
          <View key={i} style={{ width: size * 0.8, flexDirection: 'row', gap: 1.5 }}>
            <View style={[line, { width: stroke }]} />
            <View style={[line, { flex: 1 }]} />
          </View>
        ))}
      </>
    );
  }
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', gap: 2 }}>{glyph}</View>;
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
