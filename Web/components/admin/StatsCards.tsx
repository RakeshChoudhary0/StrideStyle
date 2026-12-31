import * as React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";

export function StatsCard({
  title,
  value,
  change,
  icon,
  sparkline,
  inverseTrendColor = false,
}: {
  title: string;
  value: string;
  change?: number;
  icon?: React.ReactNode;
  sparkline?: number[];
  inverseTrendColor?: boolean;
}) {
  const positive = (change ?? 0) >= 0;
  const good = inverseTrendColor ? !positive : positive;
  const points = (sparkline ?? []).slice(-12);
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const polyline = points
    .map((point, index) => {
      const x = points.length <= 1 ? 0 : (index / (points.length - 1)) * 100;
      const y = 30 - ((point - min) / Math.max(max - min, 1)) * 26;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <div className="border border-zinc-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">{title}</p>
        {icon && <span className="text-zinc-500">{icon}</span>}
      </div>
      <p className="mt-2 text-2xl font-black tracking-tight text-zinc-950">{value}</p>
      <div className="mt-2 flex items-center justify-between gap-2">
        {change !== undefined ? (
          <span className={`inline-flex items-center gap-1 text-[11px] font-semibold ${good ? "text-emerald-600" : "text-red-600"}`}>
            {positive ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
            {Math.abs(change).toFixed(1)}%
          </span>
        ) : (
          <span />
        )}
        {points.length > 1 && (
          <svg viewBox="0 0 100 32" preserveAspectRatio="none" className="h-7 w-24 text-accent">
            <polyline fill="none" stroke="currentColor" strokeWidth="2" points={polyline} />
          </svg>
        )}
      </div>
    </div>
  );
}
