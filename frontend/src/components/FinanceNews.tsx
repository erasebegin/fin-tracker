import { createResource, For, Show } from "solid-js";
import { getFinanceNews } from "../lib/pocketbase";

function formatTimestamp(value: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export default function FinanceNews() {
  const [news] = createResource(() => true, () => getFinanceNews());

  return (
    <section class="panel finance-news-panel" aria-label="Finance headlines">
      <header class="panel-heading finance-news-heading">
        <div><div class="eyebrow">LATEST</div><h2>Finance headlines</h2></div>
        <Show when={news()?.updatedAt}><small>Updated {formatTimestamp(news()!.updatedAt)}</small></Show>
      </header>
      <Show when={!news.loading} fallback={<p class="finance-news-state">Loading headlines…</p>}>
        <Show when={!news.error} fallback={<p class="finance-news-state">{String(news.error?.message || news.error)}</p>}>
          <Show when={(news()?.articles.length ?? 0) > 0} fallback={<p class="finance-news-state">No headlines available.</p>}>
            <ul class="finance-news-list">
              <For each={news()?.articles ?? []}>{(article) => <li class="finance-news-item">
                <a class="finance-news-link" href={article.url} target="_blank" rel="noopener noreferrer">{article.title}</a>
                <div class="finance-news-meta">
                  <Show when={article.source}><span>{article.source}</span></Show>
                  <Show when={article.source && article.publishedAt}><span aria-hidden="true">·</span></Show>
                  <Show when={article.publishedAt}><time datetime={article.publishedAt}>{formatTimestamp(article.publishedAt)}</time></Show>
                </div>
              </li>}</For>
            </ul>
          </Show>
        </Show>
      </Show>
    </section>
  );
}
