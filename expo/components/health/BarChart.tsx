import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Easing, type LayoutChangeEvent } from 'react-native';
import Svg, { Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { pinkTheme } from '@/constants/colors';
import { type } from '@/constants/design';
import { useReducedMotion } from '@/hooks/useReducedMotion';

/** A count/total for a bar, a low-high range (heart rate), or no data. */
export type BarValue = number | { low: number; high: number } | null;

type BarChartProps = {
  values: BarValue[];
  /** One per bar; null leaves that bar unlabelled. */
  labels: (string | null)[];
  color: string;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  /** Bars grow in again whenever this changes (new range or period). */
  animationKey: string;
  /** Smallest top of the scale, so one session doesn't fill the chart. */
  minScale?: number;
  /** Shown over an empty chart. */
  emptyText?: string;
  accessibilityLabel: string;
};

const PLOT_HEIGHT = 168;
const AXIS_WIDTH = 36;
const LABEL_HEIGHT = 22;
/** Room above and below the plot so the top and bottom scale labels,
 * which are centred on their gridlines, aren't clipped. */
const V_PAD = 8;
const GRID_COLOR = 'rgba(23, 18, 21, 0.1)';

const isRange = (v: BarValue): v is { low: number; high: number } => typeof v === 'object' && v !== null;

/** 1, 2 or 5 x a power of ten, so there are about three gridlines. */
function niceStep(max: number): number {
  const raw = Math.max(max, 1) / 3;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalized = raw / magnitude;
  const step = (normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10) * magnitude;
  return Math.max(1, step);
}

function scaleFor(values: BarValue[], minScale: number): { min: number; max: number; ticks: number[] } {
  const ranges = values.filter(isRange);
  if (ranges.length > 0) {
    // Heart rate: a zoomed-in window around the data, like Apple Health.
    const low = Math.floor((Math.min(...ranges.map((r) => r.low)) - 10) / 20) * 20;
    const high = Math.ceil((Math.max(...ranges.map((r) => r.high)) + 10) / 20) * 20;
    const step = niceStep(high - low);
    const ticks: number[] = [];
    for (let t = Math.ceil(low / step) * step; t <= high; t += step) ticks.push(t);
    return { min: low, max: high, ticks };
  }
  const largest = Math.max(minScale, ...values.map((v) => (typeof v === 'number' ? v : 0)));
  const step = niceStep(largest);
  const top = Math.ceil(largest / step) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= top; t += step) ticks.push(t);
  return { min: 0, max: top, ticks };
}

/** A bar with only its top corners rounded, sitting on the baseline. */
function roundedTopBar(x: number, y: number, width: number, height: number, radius: number): string {
  const r = Math.min(radius, width / 2, height);
  return `M${x},${y + height} L${x},${y + r} Q${x},${y} ${x + r},${y} L${x + width - r},${y} Q${x + width},${y} ${x + width},${y + r} L${x + width},${y + height} Z`;
}

function formatTick(value: number): string {
  return value >= 1000 ? `${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k` : String(value);
}

/**
 * Apple Health-style bar chart: dotted gridlines with the scale on the
 * right, bars rounded at the top, and tap a bar to select it (the rest dim,
 * and the caller shows that bar's value). Heart rate passes low-high ranges
 * instead, drawn as capsules on a zoomed-in scale.
 */
export default function BarChart({
  values,
  labels,
  color,
  selectedIndex,
  onSelect,
  animationKey,
  minScale = 2,
  emptyText,
  accessibilityLabel,
}: BarChartProps) {
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [grow] = useState(() => new Animated.Value(reducedMotion ? 1 : 0));

  useEffect(() => {
    if (reducedMotion) {
      grow.setValue(1);
      return;
    }
    grow.setValue(0);
    Animated.timing(grow, { toValue: 1, duration: 480, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [animationKey, grow, reducedMotion]);

  const scale = useMemo(() => scaleFor(values, minScale), [values, minScale]);
  const plotWidth = Math.max(0, width - AXIS_WIDTH);
  const slot = values.length ? plotWidth / values.length : 0;
  const barWidth = Math.min(22, Math.max(2, slot * 0.62));
  const y = (value: number) => PLOT_HEIGHT - ((value - scale.min) / (scale.max - scale.min || 1)) * PLOT_HEIGHT;
  const isEmpty = values.every((v) => v === null || v === 0);

  const handlePress = (locationX: number) => {
    if (!slot || locationX > plotWidth) return onSelect(null);
    const index = Math.min(values.length - 1, Math.max(0, Math.floor(locationX / slot)));
    const value = values[index];
    if (value === null || value === 0 || index === selectedIndex) return onSelect(null);
    onSelect(index);
  };

  return (
    <View onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)} accessibilityLabel={accessibilityLabel}>
      {width > 0 && (
        <Pressable onPress={(e) => handlePress(e.nativeEvent.locationX)} accessibilityRole="adjustable">
          <View style={{ height: PLOT_HEIGHT + V_PAD * 2 }}>
            <Svg width={width} height={PLOT_HEIGHT + V_PAD * 2} style={StyleSheet.absoluteFill}>
              {scale.ticks.map((tick) => {
                const ty = V_PAD + Math.min(PLOT_HEIGHT - 0.5, Math.max(0.5, y(tick)));
                const isBaseline = tick === scale.min && scale.min === 0;
                return (
                  <React.Fragment key={tick}>
                    <Line
                      x1={0}
                      x2={plotWidth}
                      y1={ty}
                      y2={ty}
                      stroke={GRID_COLOR}
                      strokeWidth={1}
                      strokeDasharray={isBaseline ? undefined : '2 4'}
                    />
                    <SvgText x={plotWidth + 8} y={ty + 4} fontSize={11} fontWeight="500" fill={pinkTheme.textTertiary}>
                      {formatTick(tick)}
                    </SvgText>
                  </React.Fragment>
                );
              })}
            </Svg>
            <Animated.View
              pointerEvents="none"
              style={[styles.bars, { transformOrigin: 'bottom', transform: [{ scaleY: grow }] }]}
            >
              <Svg width={plotWidth} height={PLOT_HEIGHT}>
                {values.map((value, index) => {
                  if (value === null || value === 0) return null;
                  const x = index * slot + (slot - barWidth) / 2;
                  const opacity = selectedIndex === null || selectedIndex === index ? 1 : 0.3;
                  if (isRange(value)) {
                    const top = y(value.high);
                    const height = Math.max(barWidth, y(value.low) - top);
                    return (
                      <Rect key={index} x={x} y={top} width={barWidth} height={height} rx={barWidth / 2} fill={color} opacity={opacity} />
                    );
                  }
                  const top = y(value);
                  const height = Math.max(3, PLOT_HEIGHT - top);
                  return (
                    <Path key={index} d={roundedTopBar(x, PLOT_HEIGHT - height, barWidth, height, 4)} fill={color} opacity={opacity} />
                  );
                })}
              </Svg>
            </Animated.View>
            {isEmpty && emptyText ? (
              <View pointerEvents="none" style={[styles.emptyOverlay, styles.bars, { width: plotWidth }]}>
                <Text style={styles.emptyText}>{emptyText}</Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.labels, { width: plotWidth }]}>
            {labels.map((label, index) =>
              label ? (
                <Text
                  key={index}
                  numberOfLines={1}
                  style={[
                    styles.label,
                    {
                      left: Math.min(plotWidth - 44, Math.max(0, index * slot + slot / 2 - 22)),
                      color: selectedIndex === index ? pinkTheme.text : pinkTheme.textTertiary,
                    },
                  ]}
                >
                  {label}
                </Text>
              ) : null,
            )}
          </View>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  bars: {
    position: 'absolute',
    top: V_PAD,
    left: 0,
    height: PLOT_HEIGHT,
  },
  labels: {
    height: LABEL_HEIGHT,
  },
  label: {
    ...type.caption,
    fontWeight: '500',
    position: 'absolute',
    top: 6,
    width: 44,
    textAlign: 'center',
  },
  emptyOverlay: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    ...type.footnote,
    color: pinkTheme.textSecondary,
    backgroundColor: pinkTheme.cardBg,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    overflow: 'hidden',
  },
});
