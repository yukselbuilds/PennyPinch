import type { ActivityRow } from "../../lib/activity";
import { formatMetricNumber, formatMetricPercent, type MetricTotals } from "../../lib/metrics";
import type { PreferenceLanguage } from "../../lib/preferences";

type Comparison = Pick<MetricTotals, "saved_tokens" | "saved_percent">;

const copy = {
  tr: { reduced: "Azaldı", increased: "Arttı", unchanged: "Değişmedi", unknown: "Ölçülemedi", conflict: "Ölçüm çakışması", tokens: "token" },
  en: { reduced: "Reduced", increased: "Increased", unchanged: "Unchanged", unknown: "Unmeasurable", conflict: "Measurement conflict", tokens: "tokens" },
} as const;

export function requestComparison(row: ActivityRow): MetricTotals | null {
  return row.measurement === "measured" && row.totals.status === "measured" ? row.totals : null;
}

export function InputChange({ comparison, conflict = false, language }: {
  comparison: Comparison | null;
  conflict?: boolean;
  language: PreferenceLanguage;
}) {
  const text = copy[language];
  const saved = conflict ? null : comparison?.saved_tokens ?? null;
  const state = saved === null ? "unknown" : saved > 0 ? "reduced" : saved < 0 ? "increased" : "unchanged";
  const sign = state === "reduced" ? "−" : state === "increased" ? "+" : "";
  const percent = comparison?.saved_percent ?? null;
  return <span className={`activity__change activity__change--${state}`}>
    <strong className="activity__change-label">{conflict ? text.conflict : text[state]}</strong>
    {saved !== null && <span className="activity__change-value">
      {sign}{formatMetricNumber(Math.abs(saved), language)} {language === "en" && Math.abs(saved) === 1 ? "token" : text.tokens}
      {percent !== null && <> · {formatMetricPercent(Math.abs(percent), language)}</>}
    </span>}
  </span>;
}
