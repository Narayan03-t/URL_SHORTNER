class MetricsCollector {
  constructor() {
    this.startedAt = Date.now();
    this.totalRequests = 0;
    this.error4xx = 0;
    this.error5xx = 0;
    this.totalRedirects = 0;
    this.totalCreated = 0;
    this.latencySumMs = 0;
    this.latencyMaxMs = 0;
  }

  recordRequest(statusCode, durationMs) {
    this.totalRequests += 1;
    if (statusCode >= 400 && statusCode < 500) this.error4xx += 1;
    if (statusCode >= 500) this.error5xx += 1;
    this.latencySumMs += durationMs;
    if (durationMs > this.latencyMaxMs) this.latencyMaxMs = durationMs;
  }

  recordRedirect() {
    this.totalRedirects += 1;
  }

  recordUrlCreated() {
    this.totalCreated += 1;
  }

  snapshot() {
    const avgLatencyMs =
      this.totalRequests > 0 ? Number((this.latencySumMs / this.totalRequests).toFixed(2)) : 0;
    const errorRate =
      this.totalRequests > 0
        ? Number((((this.error4xx + this.error5xx) / this.totalRequests) * 100).toFixed(2))
        : 0;
    const mem = process.memoryUsage();

    return {
      uptimeSeconds: Math.floor((Date.now() - this.startedAt) / 1000),
      requests: {
        total: this.totalRequests,
        error4xx: this.error4xx,
        error5xx: this.error5xx,
        errorRatePercent: errorRate,
      },
      latencyMs: {
        avg: avgLatencyMs,
        max: Number(this.latencyMaxMs.toFixed(2)),
      },
      domain: {
        urlsCreated: this.totalCreated,
        redirectsServed: this.totalRedirects,
      },
      memoryBytes: {
        rss: mem.rss,
        heapUsed: mem.heapUsed,
      },
    };
  }
}

export const metrics = new MetricsCollector();
