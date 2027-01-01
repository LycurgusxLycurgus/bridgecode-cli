import { assertProjectDirectory } from "./manifest.mjs";
import { computeMetrics as engineMetrics, writeMetrics, formatMetrics, METRICS_PATH, CONFIG_PATH, THRESHOLDS, globToRegExp, approxTokens, countCriteria } from "./project-metrics.mjs";

export { formatMetrics, METRICS_PATH, CONFIG_PATH, THRESHOLDS, globToRegExp, approxTokens, countCriteria };
export async function computeMetrics(project) {
  const root = await assertProjectDirectory(project);
  return { root, ...engineMetrics(root) };
}
export async function runMetrics({ project = "." } = {}) {
  return writeMetrics(await assertProjectDirectory(project));
}
