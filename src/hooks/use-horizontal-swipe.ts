// Horizontal swipe gesture for stepping day / month / year.
// Claims the responder only for clear horizontal moves, so vertical scrolling and taps stay untouched.
import { useMemo } from 'react';
import { PanResponder, type GestureResponderHandlers } from 'react-native';

type Options = {
  onSwipeLeft: () => void; // finger moves left: next
  onSwipeRight: () => void; // finger moves right: previous
  threshold?: number;
};

export function useHorizontalSwipe({ onSwipeLeft, onSwipeRight, threshold = 42 }: Options): GestureResponderHandlers {
  return useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) =>
          Math.abs(g.dx) > 14 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderTerminationRequest: () => false,
        onPanResponderRelease: (_, g) => {
          if (Math.abs(g.dx) < threshold && Math.abs(g.vx) < 0.35) return;
          if (g.dx < 0) onSwipeLeft();
          else onSwipeRight();
        },
      }).panHandlers,
    [onSwipeLeft, onSwipeRight, threshold],
  );
}
