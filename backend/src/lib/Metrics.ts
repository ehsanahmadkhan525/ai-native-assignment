/**
 * Lightweight in-process metrics for the "monitoring" challenge. Tracks request
 * volume, average response time, and error rate. Exposed via GET /cache-status.
 */
export interface MetricsSnapshot {
  totalRequests: number;
  averageResponseMs: number;
  errorRate: number; // fraction in [0, 1]
}

export class Metrics {
  private totalRequests = 0;
  private sumResponseMs = 0;
  private errorResponses = 0;

  /** Record one finished request. `statusCode >= 400` counts as an error. */
  record(durationMs: number, statusCode: number): void {
    this.totalRequests++;
    this.sumResponseMs += durationMs;
    if (statusCode >= 400) this.errorResponses++;
  }

  snapshot(): MetricsSnapshot {
    const avg = this.totalRequests === 0 ? 0 : this.sumResponseMs / this.totalRequests;
    const errorRate = this.totalRequests === 0 ? 0 : this.errorResponses / this.totalRequests;
    return {
      totalRequests: this.totalRequests,
      averageResponseMs: Math.round(avg * 100) / 100, // 2 decimal places
      errorRate: Math.round(errorRate * 1000) / 1000, // 3 decimal places
    };
  }
}
