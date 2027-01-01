import { createMemo, createSignal, For, onCleanup, onMount, Show } from "solid-js";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-solid";
import type { NetWorthPoint, NetWorthSeries } from "../lib/finance";
import { formatCurrency } from "../lib/format";
import Amount from "./Amount";

export const netWorthRanges = ["7D", "30D", "3M", "6M", "1Y", "All"] as const;
export type NetWorthRange = typeof netWorthRanges[number];

const rangeLabels: Record<NetWorthRange, string> = {
  "7D": "over the last 7 days",
  "30D": "over the last 30 days",
  "3M": "over the last 3 months",
  "6M": "over the last 6 months",
  "1Y": "over the last year",
  "All": "all time",
};

const colors = ["#287A5D", "#8570c2", "#d28a4b", "#4386c6", "#c35f72"];
const negativeColor = "#C45151";
const plot = { left: 76, top: 18, bottom: 164, height: 204 };
const tooltip = { width: 138, height: 45 };

function shortDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function tooltipDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(date);
}

function axisCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: currency.toUpperCase(),
      notation: "compact",
      maximumFractionDigits: Math.abs(value) >= 1000 ? 1 : 0,
    }).format(value);
  } catch {
    return `${currency.toUpperCase()} ${value.toFixed(0)}`;
  }
}

function niceStep(value: number): number {
  if (!Number.isFinite(value) || value <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(value));
  const normalized = value / magnitude;
  const step = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 2.5 ? 2.5 : normalized <= 5 ? 5 : 10;
  return step * magnitude;
}

function geometry(points: NetWorthPoint[], right: number) {
  const values = points.map((point) => point.amount);
  const firstValue = values[0] ?? 0;
  const minimum = Math.min(...values, firstValue);
  const maximum = Math.max(...values, firstValue);
  const spread = maximum - minimum;
  const padding = spread === 0 ? Math.max(Math.abs(maximum) * 0.02, 1) : spread * 0.12;
  const step = niceStep((spread + padding * 2) / 3);
  const low = Math.floor((minimum - padding) / step) * step;
  const high = Math.ceil((maximum + padding) / step) * step;
  const y = (value: number) => plot.top + ((high - value) / Math.max(high - low, 1)) * (plot.bottom - plot.top);
  const zeroY = y(0);
  const hasZero = low <= 0 && high >= 0;
  const baseline = hasZero ? zeroY : low > 0 ? plot.bottom : plot.top;
  const coords = points.map((point, index) => ({
    x: plot.left + (index / Math.max(points.length - 1, 1)) * (right - plot.left),
    y: y(point.amount),
  }));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
  const first = coords[0] ?? { x: plot.left, y: baseline };
  const last = coords.at(-1) ?? first;
  const tickCount = Math.round((high - low) / step);
  const ticks = Array.from({ length: tickCount + 1 }, (_, index) => {
    const value = low + index * step;
    return { value, y: y(value) };
  });
  return {
    coords,
    line,
    area: `${line} L${last.x.toFixed(2)},${baseline.toFixed(2)} L${first.x.toFixed(2)},${baseline.toFixed(2)} Z`,
    latest: last,
    baseline,
    hasZero,
    zeroY,
    ticks,
  };
}

function SeriesChart(props: { series: NetWorthSeries; index: number }) {
  let svg: SVGSVGElement | undefined;
  let resizeObserver: ResizeObserver | undefined;
  const [chartWidth, setChartWidth] = createSignal(720);
  const [activeIndex, setActiveIndex] = createSignal<number>();
  const plotRight = () => Math.max(plot.left + 100, chartWidth() - 16);
  const shape = createMemo(() => geometry(props.series.points, plotRight()));
  const color = () => colors[props.index % colors.length];

  onMount(() => {
    if (!svg) return;
    setChartWidth(svg.getBoundingClientRect().width || 720);
    if ("ResizeObserver" in window) {
      resizeObserver = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width > 0) setChartWidth(entry.contentRect.width);
      });
      resizeObserver.observe(svg);
    }
  });
  onCleanup(() => resizeObserver?.disconnect());
  const active = createMemo(() => {
    const index = activeIndex();
    if (index === undefined) return undefined;
    const point = props.series.points[index];
    const coordinate = shape().coords[index];
    return point && coordinate ? { point, coordinate } : undefined;
  });
  const tooltipPosition = createMemo(() => {
    const current = active();
    if (!current) return { x: 0, y: 0 };
    return {
      x: current.coordinate.x > plotRight() - tooltip.width - 14
        ? current.coordinate.x - tooltip.width - 12
        : current.coordinate.x + 12,
      y: Math.max(3, Math.min(plot.bottom - tooltip.height, current.coordinate.y - tooltip.height - 10)),
    };
  });

  function trackPointer(event: PointerEvent) {
    const svg = event.currentTarget as SVGSVGElement;
    const bounds = svg.getBoundingClientRect();
    if (!bounds.width || props.series.points.length === 0) return;
    const x = ((event.clientX - bounds.left) / bounds.width) * chartWidth();
    const ratio = (x - plot.left) / (plotRight() - plot.left);
    const index = Math.round(ratio * (props.series.points.length - 1));
    setActiveIndex(Math.max(0, Math.min(props.series.points.length - 1, index)));
  }

  return (
    <article class="net-worth-series" style={{ "--series-color": color() }}>
      <svg
        ref={svg}
        class="net-worth-chart"
        viewBox={`0 0 ${chartWidth()} ${plot.height}`}
        role="img"
        aria-label={`${props.series.currency} net worth trend. Move the pointer across the chart for daily values.`}
        onPointerMove={trackPointer}
        onPointerDown={trackPointer}
        onPointerLeave={() => setActiveIndex(undefined)}
      >
        <title>{props.series.currency} net worth</title>
        <defs>
          <linearGradient id={`net-worth-fill-${props.index}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color={color()} stop-opacity=".14" />
            <stop offset="100%" stop-color={color()} stop-opacity="0" />
          </linearGradient>
          <linearGradient id={`net-worth-negative-fill-${props.index}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stop-color={negativeColor} stop-opacity=".12" />
            <stop offset="100%" stop-color={negativeColor} stop-opacity="0" />
          </linearGradient>
          <clipPath id={`net-worth-positive-${props.index}`}>
            <rect x="0" y="0" width={chartWidth()} height={shape().baseline} />
          </clipPath>
          <clipPath id={`net-worth-negative-${props.index}`}>
            <rect x="0" y={shape().baseline} width={chartWidth()} height={plot.height - shape().baseline} />
          </clipPath>
        </defs>
        <For each={shape().ticks}>{(tick) => <>
          <line x1={plot.left} x2={plotRight()} y1={tick.y} y2={tick.y} class="net-worth-gridline" />
          <text x={plot.left - 12} y={tick.y + 4} text-anchor="end" class="net-worth-axis-label">{axisCurrency(tick.value, props.series.currency)}</text>
        </>}</For>
        <path d={shape().area} fill={`url(#net-worth-fill-${props.index})`} clip-path={`url(#net-worth-positive-${props.index})`} />
        <path d={shape().area} fill={`url(#net-worth-negative-fill-${props.index})`} clip-path={`url(#net-worth-negative-${props.index})`} />
        <Show when={shape().hasZero}>
          <line x1={plot.left} x2={plotRight()} y1={shape().zeroY} y2={shape().zeroY} class="net-worth-zero-line" />
        </Show>
        <path d={shape().line} fill="none" stroke={color()} stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round" clip-path={`url(#net-worth-positive-${props.index})`} />
        <path d={shape().line} fill="none" stroke={negativeColor} stroke-width="3.25" stroke-linecap="round" stroke-linejoin="round" clip-path={`url(#net-worth-negative-${props.index})`} />
        <circle cx={shape().latest.x} cy={shape().latest.y} r="4.5" fill={props.series.points.at(-1)!.amount < 0 ? negativeColor : color()} class="net-worth-latest-dot" />
        <text x={plot.left} y="194" text-anchor="start" class="net-worth-axis-label">{shortDate(props.series.points[0]?.date ?? new Date())}</text>
        <text x={plotRight()} y="194" text-anchor="end" class="net-worth-axis-label">{shortDate(props.series.points.at(-1)?.date ?? new Date())}</text>
        <Show when={active()}>
          <g class="net-worth-tooltip" pointer-events="none">
            <line x1={active()!.coordinate.x} x2={active()!.coordinate.x} y1={plot.top} y2={plot.bottom} class="net-worth-crosshair" />
            <circle cx={active()!.coordinate.x} cy={active()!.coordinate.y} r="5" fill={active()!.point.amount < 0 ? negativeColor : color()} class="net-worth-active-dot" />
            <rect x={tooltipPosition().x} y={tooltipPosition().y} width={tooltip.width} height={tooltip.height} rx="8" class="net-worth-tooltip-box" />
            <text x={tooltipPosition().x + 10} y={tooltipPosition().y + 16} class="net-worth-tooltip-date">{tooltipDate(active()!.point.date)}</text>
            <text x={tooltipPosition().x + 10} y={tooltipPosition().y + 35} class="net-worth-tooltip-value">{formatCurrency(active()!.point.amount, props.series.currency)}</text>
          </g>
        </Show>
      </svg>
    </article>
  );
}

export default function NetWorthChart(props: {
  series: NetWorthSeries[];
  baseCurrency: string;
  range: NetWorthRange;
  onRangeChange: (range: NetWorthRange) => void;
}) {
  const currentSeries = () => props.series[0];
  const currentAmount = () => currentSeries()?.points.at(-1)?.amount;
  const trend = createMemo(() => {
    const points = currentSeries()?.points ?? [];
    const first = points[0]?.amount ?? 0;
    const latest = points.at(-1)?.amount ?? 0;
    const change = latest - first;
    const percentage = first === 0 ? 0 : Math.abs((change / first) * 100);
    return {
      direction: change > 0 ? "up" as const : change < 0 ? "down" as const : "flat" as const,
      label: `${formatCurrency(Math.abs(change), props.baseCurrency)} (${percentage.toFixed(2)}%) ${rangeLabels[props.range]}`,
    };
  });

  return (
    <section class="panel net-worth-panel" aria-label={`Net worth in ${props.baseCurrency}`}>
      <div class="panel-heading net-worth-heading">
        <div class="net-worth-summary">
          <div class="net-worth-title"><h2>Net worth</h2><Show when={currentSeries()}><span>{currentSeries()!.accounts} {currentSeries()!.accounts === 1 ? "account" : "accounts"}</span></Show></div>
          <Show when={currentAmount() !== undefined}>
            <div class="balance-value net-worth-figure"><Amount value={currentAmount()!} currency={props.baseCurrency} /></div>
            <div class={`card-trend is-${trend().direction}`}>
              <Show when={trend().direction === "up"}><ArrowUpRight size={14} aria-hidden="true" /></Show>
              <Show when={trend().direction === "down"}><ArrowDownRight size={14} aria-hidden="true" /></Show>
              <Show when={trend().direction === "flat"}><Minus size={14} aria-hidden="true" /></Show>
              <span>{trend().label}</span>
            </div>
          </Show>
        </div>
        <div class="chart-range-selector" role="group" aria-label="Net worth chart period">
          <For each={netWorthRanges}>{(range) => <button type="button" classList={{ active: props.range === range }} aria-pressed={props.range === range} onClick={() => props.onRangeChange(range)}>{range}</button>}</For>
        </div>
      </div>
      <Show when={props.series.length > 0} fallback={<div class="empty-state compact"><strong>Net worth unavailable</strong><p>Imported exchange rates are missing or incomplete.</p></div>}>
        <div class="net-worth-canvas"><For each={props.series}>{(series, index) => <SeriesChart series={series} index={index()} />}</For></div>
      </Show>
    </section>
  );
}
