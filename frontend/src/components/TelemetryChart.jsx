import React, { useState, useEffect } from 'react';
import {
  ResponsiveContainer, LineChart, Line,
  XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from 'recharts';
import { fetchTelemetry } from '../api';
import { getThemeColors } from '../theme';

const CHANNELS = [1, 2, 3, 5, 7, 10, 14, 15, 18, 20, 24, 27];
const CH_LABELS = {
  1: 'A1', 2: 'D1', 3: 'D2', 5: 'MID', 7: 'P1W', 10: 'D3',
  14: 'P1D', 15: 'P1B', 18: 'D4', 20: 'P2W', 24: 'A2', 27: 'SOF'
};

const CustomTooltip = ({ active, payload, label, unit = 'm/s²' }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-surface border border-border-strong px-2.5 py-1.5 rounded-swiss shadow-swiss font-mono text-xs text-text-primary">
      <p className="text-[10px] text-text-muted mb-0.5">{label}</p>
      <p className="font-bold">
        {payload[0]?.value?.toFixed(4)} {unit}
      </p>
    </div>
  );
};

export default function TelemetryChart({
  segmentId,
  channel,
  viewMode,
  onChannelChange,
  onViewModeChange,
  isDamage,
  isDark = true,
  tall,
  compact
}) {
  const [telemetry, setTelemetry] = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [error,     setError]     = useState(false);

  const colors = getThemeColors(isDark);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError(false);
    fetchTelemetry(segmentId, channel, 120)
      .then(data => {
        if (alive) {
          setTelemetry(data);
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
  }, [segmentId, channel]);

  const waveData    = telemetry?.waveform || [];
  const fftData     = telemetry?.spectrum || [];
  const domFreq     = telemetry?.fundamental_frequency_hz?.toFixed(3) ?? '—';
  const chartHeight = tall ? 340 : compact ? 220 : 270;

  // Swiss functional signal colors
  const lineColor   = isDamage ? colors.signalCritical : colors.signalInfo;

  return (
    <div className="bg-surface border border-border-subtle rounded-swiss shadow-swiss overflow-hidden">
      
      {/* ── Panel Header ─────────────────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 bg-subtle/30">
        <div>
          <h3 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
            {viewMode === 'fft' ? 'FFT Power Spectrum (0.5 – 30 Hz)' : 'Time-Domain Waveform Telemetry'}
          </h3>
          <p className="font-mono text-[11px] text-text-secondary mt-0.5">
            CH{String(channel).padStart(2,'0')} · Seg #{segmentId} · Dominant Mode: {domFreq} Hz
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Waveform / FFT Mode Segmented Switch */}
          <div className="bg-subtle border border-border-subtle p-0.5 rounded-swiss flex items-center">
            {['waveform', 'fft'].map(m => (
              <button
                key={m}
                onClick={() => onViewModeChange(m)}
                className={`px-3 py-1 text-[10px] font-bold tracking-[0.08em] uppercase rounded-swiss transition-all focus-visible:ring-1 focus-visible:ring-signal-warning outline-none ${
                  viewMode === m
                    ? 'bg-surface text-text-primary shadow-swiss font-black'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                {m === 'waveform' ? 'Waveform' : 'FFT Spectrum'}
              </button>
            ))}
          </div>

          {/* Condition Tag */}
          <div className={`px-2 py-0.5 rounded-swiss border font-mono text-[10px] font-bold ${
            isDamage
              ? 'border-signal-critical text-signal-critical bg-signal-critical-subtle'
              : 'border-border-strong text-text-secondary bg-subtle'
          }`}>
            {isDamage ? 'DAMAGE' : 'BASELINE'}
          </div>
        </div>
      </div>

      {/* ── Channel Selector Strip ───────────────────────────────────────── */}
      <div className="border-b border-border-subtle px-4 py-2 flex items-center gap-1.5 overflow-x-auto bg-surface">
        <span className="text-[10px] font-bold tracking-wider uppercase text-text-muted mr-1 hidden sm:inline">
          Sensor:
        </span>
        {CHANNELS.map(ch => {
          const isSelected = ch === channel;
          return (
            <button
              key={ch}
              onClick={() => onChannelChange(ch)}
              className={`px-2 py-1 text-[10px] font-mono font-bold tracking-tight rounded-swiss border transition-all whitespace-nowrap focus-visible:ring-1 focus-visible:ring-signal-warning outline-none ${
                isSelected
                  ? 'bg-signal-warning text-black border-signal-warning font-black shadow-swiss'
                  : 'bg-subtle text-text-secondary hover:bg-elevated hover:text-text-primary border-border-subtle'
              }`}
            >
              CH{String(ch).padStart(2,'0')} <span className="opacity-70 font-normal">{CH_LABELS[ch]}</span>
            </button>
          );
        })}
      </div>

      {/* ── Chart Canvas Area ────────────────────────────────────────────── */}
      <div style={{ height: chartHeight }} className="p-3 pr-4 relative">
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-2">
            <div className="w-48 h-0.5 bg-border-strong overflow-hidden relative">
              <div className="w-16 h-full bg-signal-warning animate-swiss-pulse" />
            </div>
            <p className="font-mono text-[11px] text-text-muted">
              Sampling telemetry segment #{segmentId}...
            </p>
          </div>
        ) : error ? (
          <div className="h-full flex items-center justify-center p-4">
            <div className="border border-signal-critical bg-signal-critical-subtle p-3 rounded-swiss max-w-md text-center">
              <p className="font-mono text-xs font-bold text-signal-critical">
                [ERR] Telemetry acquisition offline. Verify FastAPI server on port 8000.
              </p>
            </div>
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {viewMode === 'waveform' ? (
              <LineChart data={waveData} margin={{ left: 6, right: 10, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="2 3" stroke={colors.chartGrid} vertical={false} />
                <XAxis
                  dataKey="time"
                  stroke={colors.borderSubtle}
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                  tickFormatter={v => `${v}s`}
                  interval="preserveStartEnd"
                />
                <YAxis
                  stroke={colors.borderSubtle}
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                  unit=" m/s²"
                  domain={['auto', 'auto']}
                  width={68}
                />
                <Tooltip content={<CustomTooltip unit="m/s²" />} />
                <ReferenceLine y={0} stroke={colors.borderStrong} strokeDasharray="3 3" opacity={0.6} />
                <Line
                  type="monotone"
                  dataKey="amplitude"
                  stroke={lineColor}
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            ) : (
              <LineChart data={fftData} margin={{ left: 6, right: 10, top: 8, bottom: 4 }}>
                <CartesianGrid strokeDasharray="2 3" stroke={colors.chartGrid} vertical={false} />
                <XAxis
                  dataKey="frequency"
                  stroke={colors.borderSubtle}
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                  tickFormatter={v => `${v}Hz`}
                  interval="preserveStartEnd"
                />
                <YAxis
                  stroke={colors.borderSubtle}
                  tick={{ fontSize: 10, fontFamily: 'JetBrains Mono, monospace', fill: colors.chartAxis }}
                  width={52}
                />
                <Tooltip content={<CustomTooltip unit="mag" />} />
                <ReferenceLine
                  x={isDamage ? 3.42 : 3.85}
                  stroke={lineColor}
                  strokeDasharray="3 3"
                  label={{
                    value: `${isDamage ? '3.42' : '3.85'} Hz Mode`,
                    fill: lineColor,
                    fontSize: 10,
                    fontFamily: 'JetBrains Mono, monospace',
                    position: 'insideTopRight'
                  }}
                />
                <Line
                  type="monotone"
                  dataKey="amplitude"
                  stroke={lineColor}
                  strokeWidth={1.5}
                  dot={false}
                  isAnimationActive={false}
                />
              </LineChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* ── Panel Footer ─────────────────────────────────────────────────── */}
      <div className="border-t border-border-subtle px-4 py-2 flex flex-wrap items-center justify-between gap-2 bg-subtle/20 font-mono text-[10px] text-text-muted">
        <span>Fs = 100.0 Hz · Butterworth 4th-Order LPF (30 Hz Cutoff)</span>
        <span>{waveData.length} Downsampled Data Points</span>
      </div>
    </div>
  );
}
