"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const AXIS = { stroke: "#6b6b76", fontSize: 11, tickLine: false, axisLine: false } as const;
const GRID = <CartesianGrid stroke="#ffffff0f" vertical={false} />;
const TOOLTIP_STYLE = {
  contentStyle: { background: "#16161a", border: "1px solid #2a2a31", borderRadius: 12, fontSize: 12 },
  labelStyle: { color: "#fff", fontWeight: 700, marginBottom: 4 },
  itemStyle: { padding: 0 },
  cursor: { stroke: "#ffffff26" },
} as const;

export interface Series {
  id: string;
  name: string;
  short: string;
  colour: string;
}

/**
 * Cumulative points per round. Series chips toggle visibility; teammates share
 * a team colour so the second driver of each team is drawn dashed.
 */
export function PointsProgressionChart({
  data,
  series,
  initialVisible = 6,
  height = 360,
}: {
  data: Record<string, number | string>[];
  series: Series[];
  initialVisible?: number;
  height?: number;
}) {
  const [visible, setVisible] = useState(() => new Set(series.slice(0, initialVisible).map((s) => s.id)));
  const dashed = useMemo(() => {
    const seen = new Set<string>();
    const out = new Set<string>();
    for (const s of series) {
      if (seen.has(s.colour)) out.add(s.id);
      seen.add(s.colour);
    }
    return out;
  }, [series]);

  const toggle = (id: string) =>
    setVisible((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1.5">
        {series.map((s) => {
          const on = visible.has(s.id);
          return (
            <button
              key={s.id}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(s.id)}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-semibold transition",
                on ? "border-ink-500 bg-ink-700 text-white" : "border-ink-700 text-dim hover:text-mute",
              )}
              title={s.name}
            >
              <span className="size-2 rounded-full" style={{ background: on ? s.colour : "#3a3a43" }} />
              {s.short}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setVisible(visible.size ? new Set() : new Set(series.map((s) => s.id)))}
          className="rounded-md px-2 py-1 text-xs font-semibold text-mute underline-offset-2 hover:text-white hover:underline"
        >
          {visible.size ? "Clear" : "Show all"}
        </button>
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 12, bottom: 5, left: -10 }}>
            {GRID}
            <XAxis dataKey="label" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...AXIS} />
            <Tooltip
              {...TOOLTIP_STYLE}
              itemSorter={(item) => -Number(item.value ?? 0)}
            />
            {series
              .filter((s) => visible.has(s.id))
              .map((s) => (
                <Line
                  key={s.id}
                  type="monotone"
                  dataKey={s.id}
                  name={s.name}
                  stroke={s.colour}
                  strokeWidth={2.25}
                  strokeDasharray={dashed.has(s.id) ? "5 4" : undefined}
                  dot={false}
                  activeDot={{ r: 4 }}
                  isAnimationActive={false}
                />
              ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Horizontal bar chart for leaderboards (wins, podiums, poles…). */
export function LeaderBarChart({
  data,
  colour = "#E10600",
  height,
  valueLabel = "Total",
}: {
  data: { label: string; value: number; colour?: string }[];
  colour?: string;
  height?: number;
  valueLabel?: string;
}) {
  const h = height ?? Math.max(200, data.length * 30);
  return (
    <div style={{ height: h }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 0 }}>
          <XAxis type="number" hide />
          <YAxis type="category" dataKey="label" width={130} {...AXIS} tick={{ fill: "#c4c4cc", fontSize: 12 }} />
          <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} formatter={(v) => [v, valueLabel]} />
          <Bar dataKey="value" radius={[0, 6, 6, 0]} isAnimationActive={false} label={{ position: "right", fill: "#9a9aa6", fontSize: 11 }}>
            {data.map((d) => (
              <Cell key={d.label} fill={d.colour ?? colour} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Championship position over seasons (lower is better, so the axis is reversed). */
export function PositionHistoryChart({
  data,
  colour,
  height = 260,
}: {
  data: { season: number; position: number | null; points: number }[];
  colour: string;
  height?: number;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 8, bottom: 0, left: -20 }}>
          {GRID}
          <XAxis dataKey="season" {...AXIS} />
          <YAxis yAxisId="pos" reversed domain={[1, "dataMax"]} allowDecimals={false} {...AXIS} />
          <YAxis yAxisId="pts" orientation="right" hide />
          <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} />
          <Bar yAxisId="pts" dataKey="points" name="Points" fill={colour} fillOpacity={0.22} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Line yAxisId="pos" type="monotone" dataKey="position" name="Championship position" stroke={colour} strokeWidth={2.5} dot={{ r: 3, fill: colour }} connectNulls isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Driver career: points per season (bars) and wins (line). */
export function CareerSeasonsChart({
  data,
  colour,
  height = 280,
}: {
  data: { season: number; points: number; wins: number; podiums: number }[];
  colour: string;
  height?: number;
}) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 10, right: 0, bottom: 0, left: -20 }}>
          {GRID}
          <XAxis dataKey="season" {...AXIS} />
          <YAxis yAxisId="pts" {...AXIS} />
          <YAxis yAxisId="count" orientation="right" allowDecimals={false} {...AXIS} />
          <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} />
          <Bar yAxisId="pts" dataKey="points" name="Points" fill={colour} fillOpacity={0.7} radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Line yAxisId="count" type="monotone" dataKey="podiums" name="Podiums" stroke="#9a9aa6" strokeWidth={2} dot={false} isAnimationActive={false} />
          <Line yAxisId="count" type="monotone" dataKey="wins" name="Wins" stroke="#fbbf24" strokeWidth={2.5} dot={{ r: 2.5 }} isAnimationActive={false} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Two seasons side by side: points of the top finishers in each. */
export function SeasonCompareChart({
  a,
  b,
  labelA,
  labelB,
  height = 300,
}: {
  a: number[];
  b: number[];
  labelA: string;
  labelB: string;
  height?: number;
}) {
  const data = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => ({
    pos: `P${i + 1}`,
    [labelA]: a[i] ?? null,
    [labelB]: b[i] ?? null,
  }));
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 0, bottom: 0, left: -20 }}>
          {GRID}
          <XAxis dataKey="pos" {...AXIS} />
          <YAxis {...AXIS} />
          <Tooltip {...TOOLTIP_STYLE} cursor={{ fill: "#ffffff08" }} />
          <Bar dataKey={labelA} fill="#E10600" radius={[4, 4, 0, 0]} isAnimationActive={false} />
          <Bar dataKey={labelB} fill="#9a9aa6" radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
