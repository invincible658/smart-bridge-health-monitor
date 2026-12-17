import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis,
  CartesianGrid, Tooltip, ReferenceLine
} from 'recharts';
import { BarChart3, X } from 'lucide-react';
import { fetchForecastEvaluation } from '../api';
import { getThemeColors } from '../theme';

export default function PerformancePanel({ isDark = true, onClose }) {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(false);

  const colors = getThemeColors(isDark);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    fetchForecastEvaluation()
      .then(res => {
        if (alive) {
          setData(res);
          setLoading(false);
        }
      })
      .catch(() => {
        if (alive) {
          setError(true);
          setLoading(false);
        }
      });
    return () => { alive = false; };
  }, []);

  return (
    <div className="bg-surface border border-border-subtle rounded-swiss shadow-swiss overflow-hidden">
      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-3 flex flex-wrap items-center justify-between gap-2 bg-subtle/30">
        <div className="flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-signal-info" />
          <div>
            <h3 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
              ARIMA(1,1,0) Performance Evaluation
            </h3>
            <p className="font-mono text-[11px] text-text-secondary">
              {data ? `${data.evaluation_window} · φ₁ = ${data.phi_1} · Drift = ${data.mean_drift_hz} Hz/step` : 'One-step-ahead stiffness degradation accuracy'}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close Performance Evaluation"
          className="px-2.5 py-1 rounded-swiss border border-border-subtle bg-subtle hover:bg-elevated text-text-secondary hover:text-text-primary font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors focus-visible:ring-2 focus-visible:ring-signal-warning outline-none"
        >
          <span>Collapse</span>
          <X className="w-3 h-3" />
        </button>
      </div>

      {loading ? (
        <div className="p-8 text-center font-mono text-xs text-text-muted">
          Computing ARIMA(1,1,0) performance evaluation metrics...
        </div>
      ) : error || !data ? (
        <div className="p-6 text-center font-mono text-xs text-signal-critical">
          Failed to fetch ARIMA evaluation metrics. Ensure FastAPI backend is running on port 8000.
        </div>
      ) : (
        <div className="p-4 lg:p-5 flex flex-col gap-4">
          {/* ── Top KPI Strip ──────────────────────────────────────────────── */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-px bg-border-subtle border border-border-subtle rounded-swiss overflow-hidden">
            <MetricCard label="MAE (Hz)" value={`${data.mae_hz.toFixed(4)} Hz`} accent="nominal" />
            <MetricCard label="RMSE (Hz)" value={`${data.rmse_hz.toFixed(4)} Hz`} accent="nominal" />
            <MetricCard label="MAPE (%)" value={`${data.mape_percent.toFixed(3)}%`} accent="info" />
            <MetricCard label="AR Param (φ₁)" value={data.phi_1.toFixed(4)} accent="warning" />
            <MetricCard label="Mean Drift (Δy)" value={`${data.mean_drift_hz.toFixed(4)} Hz`} accent="critical" />
          </div>

          {/* ── Chart + Step-by-Step Table ─────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Actual vs Fitted Line Chart */}
            <div className="border border-border-subtle rounded-swiss p-4 bg-subtle/20">
              <div className="flex items-center justify-between mb-3">
                <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-text-secondary">
                  Actual vs. One-Step-Ahead Fitted (Hz)
                </span>
                <div className="flex items-center gap-3 font-mono text-[10px]">
                  <span className="flex items-center gap-1 text-text-secondary">
                    <span className="w-2.5 h-0.5 bg-signal-info inline-block" /> Observed
                  </span>
                  <span className="flex items-center gap-1 text-text-secondary">
                    <span className="w-2.5 h-0.5 bg-signal-warning inline-block" /> Fitted
                  </span>
                </div>
              </div>

              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data.step_breakdown} margin={{ top: 8, right: 12, left: -12, bottom: 4 }}>
                    <CartesianGrid stroke={colors.chartGrid} strokeDasharray="3 3" />
                    <XAxis
                      dataKey="step"
                      tick={{ fill: colors.chartAxis, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      stroke={colors.borderSubtle}
                    />
                    <YAxis
                      domain={[3.50, 3.86]}
                      tick={{ fill: colors.chartAxis, fontSize: 10, fontFamily: 'JetBrains Mono' }}
                      stroke={colors.borderSubtle}
                      tickFormatter={v => v.toFixed(2)}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: colors.tooltipBg,
                        borderColor: colors.tooltipBorder,
                        borderRadius: '2px',
                        fontSize: '11px',
                        fontFamily: 'JetBrains Mono',
                        color: colors.tooltipText,
                      }}
                      formatter={(val, name) => [`${Number(val).toFixed(4)} Hz`, name]}
                    />
                    <ReferenceLine
                      y={3.50}
                      stroke={colors.signalCritical}
                      strokeDasharray="4 4"
                      label={{ value: '3.50 Hz Limit', fill: colors.signalCritical, fontSize: 10, position: 'insideTopRight' }}
                    />
                    <Line
                      type="monotone"
                      dataKey="actual_hz"
                      name="Observed"
                      stroke={colors.signalInfo}
                      strokeWidth={2}
                      dot={{ r: 3.5, fill: colors.signalInfo }}
                    />
                    <Line
                      type="monotone"
                      dataKey="fitted_hz"
                      name="Fitted"
                      stroke={colors.signalWarning}
                      strokeWidth={2}
                      strokeDasharray="4 3"
                      dot={{ r: 3, fill: colors.signalWarning }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Step-by-Step Error Breakdown Table */}
            <div className="border border-border-subtle rounded-swiss overflow-hidden bg-surface">
              <div className="px-3 py-2 border-b border-border-subtle bg-subtle/40">
                <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-text-secondary">
                  One-Step-Ahead Residual Breakdown
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="bg-subtle/60 border-b border-border-subtle text-text-muted text-[10px] uppercase">
                    <tr>
                      <th className="px-3 py-2">Step</th>
                      <th className="px-3 py-2">Actual</th>
                      <th className="px-3 py-2">Fitted</th>
                      <th className="px-3 py-2">Error</th>
                      <th className="px-3 py-2 text-right">APE</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {data.step_breakdown.map(row => (
                      <tr key={row.step} className="hover:bg-subtle/30">
                        <td className="px-3 py-1.5 font-bold text-text-primary">{row.step}</td>
                        <td className="px-3 py-1.5 text-text-secondary">{row.actual_hz.toFixed(4)}</td>
                        <td className="px-3 py-1.5 text-text-secondary">{row.fitted_hz.toFixed(4)}</td>
                        <td className={`px-3 py-1.5 ${row.error_hz >= 0 ? 'text-signal-nominal' : 'text-signal-warning'}`}>
                          {row.error_hz >= 0 ? `+${row.error_hz.toFixed(4)}` : row.error_hz.toFixed(4)}
                        </td>
                        <td className="px-3 py-1.5 text-right text-text-primary">{row.ape_percent.toFixed(3)}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({ label, value, accent }) {
  const colorClass = accent === 'nominal'
    ? 'text-signal-nominal'
    : accent === 'info'
    ? 'text-signal-info'
    : accent === 'warning'
    ? 'text-signal-warning'
    : accent === 'critical'
    ? 'text-signal-critical'
    : 'text-text-primary';

  return (
    <div className="bg-surface p-3">
      <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-text-muted mb-1">
        {label}
      </p>
      <p className={`font-mono text-base font-bold ${colorClass}`}>
        {value}
      </p>
    </div>
  );
}
