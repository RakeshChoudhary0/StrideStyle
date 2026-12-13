import * as React from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { ResponsiveContainer, AreaChart, Area } from "recharts";
import { cn } from "@/lib/utils";
import { Card } from "./Card";

export interface KpiCardProps {
  title: string;
  value: string;
  change: number;
  changeLabel?: string;
  icon: React.ReactNode;
  sparkline?: number[];
  inverseTrendColor?: boolean;
  onClick?: () => void;
}

export const KpiCard: React.FC<KpiCardProps> = ({
  title,
  value,
  change,
  changeLabel = "vs prev. period",
  icon,
  sparkline = [],
  inverseTrendColor = false,
  onClick,
}) => {
  const isUp = change >= 0;
  const isPositive = inverseTrendColor ? !isUp : isUp;
  const chartData = sparkline.map((val, idx) => ({ idx, val }));
  const gradientId = React.useId().replace(/:/g, "");
  const strokeColor = isPositive ? "#16A34A" : "#DC2626";

  return (
    <Card
      onClick={onClick}
      className={cn(
        "p-5 transition-colors duration-150",
        onClick && "cursor-pointer hover:border-indigo-400/60"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[var(--text-secondary)]">
            {title}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-[var(--text-primary)] tabular-nums">
            {value}
          </p>
        </div>
        <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[var(--bg-muted)] text-[#4F46E5] dark:text-indigo-400 shrink-0">
          {icon}
        </div>
      </div>

      <div className="mt-4 flex items-end justify-between gap-3">
        <div className="flex items-center gap-1.5 text-xs tabular-nums">
          <span
            className={cn(
              "inline-flex items-center gap-0.5 font-semibold",
              isPositive
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-red-600 dark:text-red-400"
            )}
          >
            {isUp ? (
              <TrendingUp className="h-3.5 w-3.5" />
            ) : (
              <TrendingDown className="h-3.5 w-3.5" />
            )}
            {isUp ? "+" : ""}
            {change}%
          </span>
          <span className="text-[var(--text-muted)] truncate">{changeLabel}</span>
        </div>

        {chartData.length > 1 && (
          <div className="h-8 w-20 shrink-0">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity={0.28} />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="val"
                  stroke={strokeColor}
                  strokeWidth={1.75}
                  fill={`url(#${gradientId})`}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </Card>
  );
};
