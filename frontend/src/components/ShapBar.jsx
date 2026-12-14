import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, ReferenceLine, CartesianGrid
} from 'recharts';
import { fetchShapExplanation } from '../api';
import { getThemeColors } from '../theme';

const CustomTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0]?.payload;
  const isPositive = (d?.attribution ?? 0) >= 0;

  return (
    <div className="bg-surface border border-border-strong px-3 py-2 rounded-swiss shadow-swiss font-mono text-xs text-text-primary max-w-xs">
      <p className="font-bold text-text-primary mb-1">{d?.feature}</p>
      <p className={`font-bold ${isPositive ? 'text-signal-critical' : 'text-signal-info'}`}>
        Attribution: {d?.attribution?.toFixed(4)}
      </p>
      {d?.description && (
        <p className="text-[10px] text-text-muted mt-1 leading-normal font-sans">
          {d.description}
        </p>
      )}
    </div>
  );
};

export default function ShapBar({
  segmentId,
  onShapSummary,
  isDamage,
  isDark = true,
  tall
}) {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(false);

  const colors = getThemeColors(isDark);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    fetchShapExplanation(segmentId)
      .then(res => {
        if (alive) {
          setData(res);
          setLoading(false);
          if (onShapSummary) {
            onShapSummary(res.summary_text ?? '');
          }
        }
      })
      .catch(() => {
        if (alive) {
          setError(true);
          setLoading(false);
        }
      });
    return () => { alive = false; };
  }, [segmentId, onShapSummary]);

  const features    = data?.shap_features ?? [];
  const chartHeight = tall ? 340 : 220;

  return (
    <div className="bg-surface border border-border-subtle rounded-swiss shadow-swiss overflow-hidden">
      
      {/* ── Panel Header ─────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2.5 flex items-center justify-between bg-subtle/30">
        <div>
          <h3 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
            SHAP Attribution
          </h3>
          <p className="font-mono text-[11px] text-text-secondary mt-0.5">
            TreeExplainer · Sensor Culprit Diagnosis
          </p>
        </div>
        <div className="border border-border-strong px-2 py-0.5 rounded-swiss font-mono text-[10px] font-bold text-text-secondary">
          XAI
        </div>
      </div>

      {/* ── Legend Row ───────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-1.5 flex items-center gap-5 bg-surface text-[10px] font-mono text-text-secondary">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-signal-critical rounded-micro inline-block" />
          <span>Pushes Toward Anomaly (+)</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 bg-signal-info rounded-micro inline-block" />
          <span>Anchors Normal State (−)</span>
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
              Calculating SHAP Shapley values...
            </p>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-4">
            <div className="border border-signal-critical bg-signal-critical-subtle p-3 rounded-swiss max-w-md text-center">
              <p className="font-mono text-xs font-bold text-signal-critical">
                [ERR] SHAP calculation failed. Check backend connection.
              </p>
            </div>
          </div>
        ) : features.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <p className="font-mono text-xs text-text-muted">No features available for this segment.</p>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={features}
              layout="vertical"
              margin={{ left: 4, right: 16, top: 4, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="2 3" stroke={colors.chartGrid} horizontal={false} />
              <XAxis
                type="number"
                stroke={colors.borderSubtle}
                tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                tickFormatter={v => v.toFixed(2)}
                domain={['auto', 'auto']}
              />
              <YAxis
                dataKey="feature"
                type="category"
                stroke={colors.borderSubtle}
                tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                width={128}
              />
              <Tooltip content={<CustomTooltip />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.02)' }} />
              <ReferenceLine x={0} stroke={colors.borderStrong} strokeWidth={1} />
              <Bar dataKey="attribution" radius={[0, 2, 2, 0]}>
                {features.map((f, i) => (
                  <Cell
                    key={i}
                    fill={f.attribution >= 0 ? colors.signalCritical : colors.signalInfo}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Panel Footer ─────────────────────────────────────────────────── */}
      <div className="border-t border-border-subtle px-4 py-2 bg-subtle/20 font-mono text-[10px] text-text-muted flex justify-between">
        <span>Segment #{segmentId} Attribution Matrix</span>
        <span>Top Contributing Predictors</span>
      </div>
    </div>
  );
}
