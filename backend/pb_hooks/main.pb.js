routerAdd("GET", "/api/finance-news", (e) => {
  const cacheKey = "financeNewsCache";
  const cacheTtlMs = 60 * 60 * 1000;
  let cached = null;

  try {
    const cacheRecord = $app.findFirstRecordByData("app_settings", "key", cacheKey);
    const value = cacheRecord.get("value");
    const cache = typeof value === "string" ? JSON.parse(value) : value;
    if (cache && Array.isArray(cache.articles) && Date.now() - Number(cache.cachedAt) < cacheTtlMs) {
      cached = cache;
    }
  } catch (_) {
    // Cache is optional; fetch fresh news if no valid cache exists.
  }

  if (cached) {
    return e.json(200, {
      articles: cached.articles,
      updatedAt: new Date(Number(cached.cachedAt)).toISOString(),
    });
  }

  const apiToken = String($os.getenv("MARKETAUX_API_TOKEN") || "").trim();
  if (!apiToken) {
    return e.json(503, { message: "Set MARKETAUX_API_TOKEN in the PocketBase server environment to enable finance news." });
  }

  const response = $http.send({
    url: "https://api.marketaux.com/v1/news/all?api_token=" + encodeURIComponent(apiToken) + "&language=en&limit=6",
    method: "GET",
    headers: { Accept: "application/json" },
    timeout: 15,
  });

  if (response.statusCode < 200 || response.statusCode >= 300 || !response.json || !Array.isArray(response.json.data)) {
    return e.json(502, { message: "Marketaux could not provide finance headlines right now." });
  }

  const articles = response.json.data.map((item) => ({
    id: String(item.uuid || item.url || ""),
    title: String(item.title || "").trim(),
    url: String(item.url || ""),
    source: String(item.source || ""),
    publishedAt: String(item.published_at || ""),
  })).filter((item) => item.title && /^https?:\/\//i.test(item.url)).slice(0, 6);
  const cachedAt = Date.now();

  try {
    const collection = $app.findCollectionByNameOrId("app_settings");
    let cacheRecord;
    try {
      cacheRecord = $app.findFirstRecordByData(collection.id, "key", cacheKey);
    } catch (_) {
      cacheRecord = new Record(collection);
      cacheRecord.set("sourceId", "marketaux-finance-news-cache");
      cacheRecord.set("key", cacheKey);
    }
    cacheRecord.set("value", { cachedAt, articles });
    $app.save(cacheRecord);
  } catch (err) {
    console.log("Finance news cache write failed:", err);
  }

  return e.json(200, {
    articles,
    updatedAt: new Date(cachedAt).toISOString(),
  });
}, $apis.requireAuth());
