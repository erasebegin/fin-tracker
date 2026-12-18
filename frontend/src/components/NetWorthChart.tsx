import { For, Show } from "solid-js";
import type { NetWorthSeries } from "../lib/finance";
import { formatCurrency } from "../lib/format";

const colors = ["#36845a", "#8570c2", "#d28a4b", "#4386c6", "#c35f72"];
const negativeColor = "#c6544a";
const plot = { left: 69, right: 354, top: 13, bottom: 120 };

function shortDate(date: Date): string {
  return new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" }).format(date);
}

function geometry(points: NetWorthSeries["points"]) {
  const values = points.map((point) => point.amount);
  const minimum = Math.min(0, ...values);
  const maximum = Math.max(0, ...values);
  const spread = maximum - minimum;
  const padding = spread === 0 ? Math.max(Math.abs(maximum) * 0.02, 1) : spread * 0.14;
  const low = minimum - padding;
  const high = maximum + padding;
  const y = (value: number) => plot.top + ((high - value) / (high - low)) * (plot.bottom - plot.top);
  const zeroY = y(0);
  const coords = points.map((point, index) => ({
    x: plot.left + (index / Math.max(points.length - 1, 1)) * (plot.right - plot.left),
    y: y(point.amount),
  }));
  const line = coords.map((point, index) => `${index === 0 ? "M" : "L"}${point.x.toFixed(2)},${point.y.toFixed(2)}`).join(" ");
  const first = coords[0] ?? { x: plot.left, y: zeroY };
  const last = coords.at(-1) ?? first;
  const ticks = [high, 0, low]
    .filter((tick) => tick === 0 || Math.abs(y(tick) - zeroY) > 13)
    .map((value) => ({ value, y: y(value) }));
  return {
    line,
    area: `${line} L${last.x.toFixed(2)},${zeroY.toFixed(2)} L${first.x.toFixed(2)},${zeroY.toFixed(2)} Z`,
    latest: last,
    zeroY,
    ticks,
  };
}

export default function NetWorthChart(props: { series: NetWorthSeries[]; baseCurrency: string }) {
  return (
    <section class="panel net-worth-panel" aria-label={`Net worth in ${props.baseCurrency} over the past 30 days`}>
      <div class="panel-heading net-worth-heading">
        <div><div class="eyebrow">30-DAY TREND</div><h2>Net worth</h2></div>
      </div>
      <Show when={props.series.length > 0} fallback={<div class="empty-state compact"><strong>Net worth unavailable</strong><p>Imported exchange rates are missing or incomplete.</p></div>}>
        <div class="net-worth-series-grid">
        <For each={props.series}>{(series, index) => {
          const shape = () => geometry(series.points);
          const color = () => colors[index() % colors.length];
          const first = () => series.points[0]?.amount ?? 0;
          const latest = () => series.points.at(-1)?.amount ?? 0;
          const change = () => latest() - first();
          return (
            <article class="net-worth-series" style={{ "--series-color": color() }}>
              <header class="net-worth-series-header">
                <div class="net-worth-series-label"><strong>{series.currency}</strong><small>{series.accounts} {series.accounts === 1 ? "account" : "accounts"}</small></div>
                <div class="net-worth-series-current"><strong classList={{ "is-negative": latest() < 0 }}>{formatCurrency(latest(), series.currency)}</strong><span>today</span></div>
              </header>
              <svg class="net-worth-chart" viewBox="0 0 360 160" role="img" aria-label={`${series.currency} net worth trend for the past 30 days`}>
                <title>{series.currency} net worth over the past 30 days</title>
                <defs>
                  <linearGradient id={`net-worth-fill-${index()}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stop-color={color()} stop-opacity=".22" />
                    <stop offset="100%" stop-color={color()} stop-opacity="0" />
                  </linearGradient>
                  <linearGradient id={`net-worth-negative-fill-${index()}`} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stop-color={negativeColor} stop-opacity=".22" />
                    <stop offset="100%" stop-color={negativeColor} stop-opacity="0" />
                  </linearGradient>
                  <clipPath id={`net-worth-positive-${index()}`}>
                    <rect x="0" y="0" width="360" height={shape().zeroY} />
                  </clipPath>
                  <clipPath id={`net-worth-negative-${index()}`}>
                    <rect x="0" y={shape().zeroY} width="360" height={160 - shape().zeroY} />
                  </clipPath>
                </defs>
                <For each={shape().ticks}>{(tick) => {
                  return <>
                    <Show when={tick.value !== 0}>
                      <line x1={plot.left} x2={plot.right} y1={tick.y} y2={tick.y} class="net-worth-gridline" />
                    </Show>
                    <text x={plot.left - 7} y={tick.y + 3} text-anchor="end" class={`net-worth-axis-label${tick.value === 0 ? " net-worth-zero-label" : ""}`}>{formatCurrency(tick.value, series.currency)}</text>
                  </>;
                }}</For>
                <path d={shape().area} fill={`url(#net-worth-fill-${index()})`} clip-path={`url(#net-worth-positive-${index()})`} />
                <path d={shape().area} fill={`url(#net-worth-negative-fill-${index()})`} clip-path={`url(#net-worth-negative-${index()})`} />
                <line x1={plot.left} x2={plot.right} y1={shape().zeroY} y2={shape().zeroY} class="net-worth-zero-line" />
                <path d={shape().line} fill="none" stroke={color()} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" clip-path={`url(#net-worth-positive-${index()})`} />
                <path d={shape().line} fill="none" stroke={negativeColor} stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" clip-path={`url(#net-worth-negative-${index()})`} />
                <circle cx={shape().latest.x} cy={shape().latest.y} r="4" fill={latest() < 0 ? negativeColor : color()} class="net-worth-latest-dot" />
                <text x={plot.left} y="149" text-anchor="start" class="net-worth-axis-label">{shortDate(series.points[0]?.date ?? new Date())}</text>
                <text x={plot.right} y="149" text-anchor="end" class="net-worth-axis-label">{shortDate(series.points.at(-1)?.date ?? new Date())}</text>
              </svg>
              <footer class="net-worth-series-footer">
                <span class={`net-worth-change ${change() > 0 ? "is-up" : change() < 0 ? "is-down" : "is-flat"}`}>
                  {change() > 0 ? "+" : change() < 0 ? "−" : ""}{formatCurrency(Math.abs(change()), series.currency)}
                </span>
                <small>30-day change</small>
              </footer>
            </article>
          );
        }}</For>
        </div>
      </Show>
    </section>
  );
}
