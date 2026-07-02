import React from 'react';
import Svg, { Rect, Text as SvgText } from 'react-native-svg';

export interface Bar {
  label: string;
  value: number;
}

/**
 * Minimal SVG bar chart for the stats dashboard (feature 6). Self-contained, no chart lib.
 */
export function BarChart({
  data,
  width = 320,
  height = 140,
  accent = '#5db4ff',
  valueFmt = (v: number) => v.toFixed(0),
}: {
  data: Bar[];
  width?: number;
  height?: number;
  accent?: string;
  valueFmt?: (v: number) => string;
}) {
  if (data.length === 0) return null;
  const max = Math.max(1, ...data.map((d) => d.value));
  const pad = 24;
  const gap = 8;
  const bw = (width - 2 * pad - gap * (data.length - 1)) / data.length;
  const chartH = height - pad;

  return (
    <Svg width={width} height={height}>
      {data.map((d, i) => {
        const h = (d.value / max) * (chartH - 16);
        const x = pad + i * (bw + gap);
        const y = chartH - h;
        return (
          <React.Fragment key={d.label}>
            <Rect x={x} y={y} width={bw} height={h} rx={4} fill={accent} opacity={0.85} />
            <SvgText x={x + bw / 2} y={y - 4} fill="#9aa5b8" fontSize={9} textAnchor="middle">
              {d.value > 0 ? valueFmt(d.value) : ''}
            </SvgText>
            <SvgText x={x + bw / 2} y={height - 6} fill="#5b6577" fontSize={9} textAnchor="middle">
              {d.label}
            </SvgText>
          </React.Fragment>
        );
      })}
    </Svg>
  );
}
