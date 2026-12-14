import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import { fetchForecast } from '../api';
import { getThemeColors } from '../theme';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-border-strong px-3 py-2 rounded-swiss shadow-swiss font-mono text-xs text-text-primary">
      <p className="text-[10px] text-text-muted mb-1 font-bold">Horizon Step {label}</p>
      {payload.map((p, i) => (
        p.value != null && (
          <p key={i} className="flex items-center gap-2 font-bold" style={{ color: p.color }}>
            <span>{p.name === 'historical' ? '[OBS] Historical:' : '[EST] Forecast:'}</span>
            <span>{p.value.toFixed(3)} Hz</span>
          </p>
        )
      ))}
    </div>
  );
};

export default function ForecastChart({ degrading = true, isDark = true, tall }) {
  const [forecast, setForecast] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(false);

  const colors = getThemeColors(isDark);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    fetchForecast(10, degrading)
      .then(res => {
        if (alive) {
          setForecast(res);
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
  }, [degrading]);

  const chartData   = forecast?.chart_data     || [];
  const willBreach  = forecast?.breach_predicted ?? false;
  const stepsLeft   = forecast?.steps_to_breach ?? null;
  const summary     = forecast?.summary ?? '';
  const chartHeight = tall ? 340 : 250;

  return (
    <div className="bg-surface border border-border-subtle rounded-swiss shadow-swiss overflow-hidden">
      
      {/* ── Panel Header ─────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-subtle/30">
        <div>
          <h3 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
            ARIMA Stiffness Degradation Forecast
          </h3>
          <p className="font-mono text-[11px] text-text-secondary mt-0.5">
            Model: ARIMA(1,1,0) · Natural Mode Tracking · Safety Boundary: 3.500 Hz
          </p>
        </div>

        <div>
          {willBreach ? (
            <div className="bg-signal-warning-subtle border border-signal-warning text-signal-warning px-2.5 py-1 rounded-swiss flex items-center gap-2 font-mono text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-signal-warning animate-swiss-pulse" />
              <span>BREACH PROJECTED AT T+{stepsLeft ?? '?'}</span>
            </div>
          ) : (
            <div className="bg-signal-nominal-subtle border border-signal-nominal text-signal-nominal px-2.5 py-1 rounded-swiss flex items-center gap-2 font-mono text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-signal-nominal" />
              <span>STIFFNESS TRAJECTORY STABLE</span>
            </div>
          )}
        </div>
      </div>

      {/* ── Legend Row ───────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2 flex flex-wrap items-center gap-6 bg-surface text-[11px] font-mono text-text-secondary">
        <div className="flex items-center gap-2">
          <span className="w-4 h-0.5 bg-signal-info inline-block" />
          <span>[OBS] Historical Trend</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-0.5 border-b border-dashed border-signal-warning inline-block" />
          <span>[EST] ARIMA Forecast</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-4 h-0.5 border-b border-dashed border-signal-critical inline-block" />
          <span className="text-signal-critical font-bold">Critical Limit (3.500 Hz)</span>
        </div>
      </div>

      {/* ── Chart Canvas Area ────────────────────────────────────────────── */}
      <div style={{ height: chartHeight }} className="p-3 pr-4 relative">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2">
            <div className="w-48 h-0.5 bg-border-strong overflow-hidden relative">
              <div className="w-16 h-full bg-signal-warning animate-swiss-pulse" />
            </div>
            <p className="font-mono text-[11px] text-text-muted">
              Fitting ARIMA(1,1,0) parameters...
            </p>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-4">
            <div className="border border-signal-critical bg-signal-critical-subtle p-3 rounded-swiss max-w-md text-center">
              <p className="font-mono text-xs font-bold text-signal-critical">
                [ERR] Forecast generation failed. Verify backend /api/forecast endpoint.
              </p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ left: 6, right: 16, top: 10, bottom: 4 }}>
              <CartesianGrid strokeDasharray="2 3" stroke={colors.chartGrid} vertical={false} />
              <XAxis
                dataKey="step"
                stroke={colors.borderSubtle}
                tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                tickFormatter={v => `T${v >= 0 ? '+' : ''}${v}`}
              />
              <YAxis
                stroke={colors.borderSubtle}
                domain={[3.2, 4.1]}
                tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                tickFormatter={v => `${v.toFixed(2)}`}
                unit=" Hz"
                width={68}
              />
              <Tooltip content={<CustomTooltip />} />
              <ReferenceLine
                y={3.50}
                stroke={colors.signalCritical}
                strokeDasharray="4 4"
                strokeWidth={1.5}
                label={{
                  value: 'Safety Threshold 3.50 Hz',
                  fill: colors.signalCritical,
                  fontSize: 10,
                  fontFamily: 'JetBrains Mono, monospace',
                  position: 'insideTopLeft'
                }}
              />
              <Line
                type="monotone"
                dataKey="historical"
                name="historical"
                stroke={colors.signalInfo}
                strokeWidth={2}
                dot={{ r: 3, fill: colors.signalInfo, strokeWidth: 0 }}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                name="forecast"
                stroke={colors.signalWarning}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={{ r: 3, fill: colors.signalWarning, strokeWidth: 0 }}
                connectNulls={false}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Panel Footer ─────────────────────────────────────────────────── */}
      <div className="border-t border-border-subtle px-4 py-2 bg-subtle/20 font-mono text-[10px] text-text-muted">
        <p className="truncate">
          {summary || 'Fitting ARIMA(1,1,0) on sequential Z24 bridge 1st bending natural frequencies.'}
        </p>
      </div>
    </div>
  );
}
