import React, { useState, useEffect, useCallback } from 'react';
import { Sun, Moon, Activity, ShieldCheck, AlertTriangle, Radio, BarChart3, ChevronDown, ChevronUp } from 'lucide-react';
import TelemetryChart from './components/TelemetryChart';
import AnomalyGauge  from './components/AnomalyGauge';
import ForecastChart from './components/ForecastChart';
import ShapBar       from './components/ShapBar';
import AiChat        from './components/AiChat';
import PerformancePanel from './components/PerformancePanel';

const TABS = ['Monitor', 'Telemetry', 'Forecast', 'SHAP', 'Advisory'];

const CHANNELS = [1, 2, 3, 5, 7, 10, 14, 15, 18, 20, 24, 27];

const CH_LABELS = {
  1:  'Abutment A1',
  2:  'Deck Span 1',
  3:  'Deck Span 2',
  5:  'Mid-Span Deck',
  7:  'Pier P1 Web',
  10: 'Deck Span 3',
  14: 'Pier P1 Deck',
  15: 'Pier P1 Base',
  18: 'Deck Span 4',
  20: 'Pier P2 Web',
  24: 'Abutment A2',
  27: 'Soffit Centre',
};

export default function App() {
  const [isDark, setIsDark] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('bridge_shm_theme');
      if (saved) return saved === 'dark';
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return true;
  });

  const [activeTab,       setActiveTab]       = useState('Monitor');
  const [segmentId,       setSegmentId]       = useState(450);
  const [channel,         setChannel]         = useState(14);
  const [viewMode,        setViewMode]        = useState('waveform'); // 'waveform' | 'fft'
  const [detectionResult, setDetectionResult] = useState(null);
  const [shapSummary,     setShapSummary]     = useState('');
  const [showPerfEval,    setShowPerfEval]    = useState(false);

  // Synchronize document element class and localStorage for theme
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
      localStorage.setItem('bridge_shm_theme', 'dark');
    } else {
      root.classList.remove('dark');
      localStorage.setItem('bridge_shm_theme', 'light');
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark(prev => !prev);

  const isDamage = segmentId > 400;

  const handleDetection = useCallback((res) => {
    setDetectionResult(res);
  }, []);

  const handleShap = useCallback((txt) => {
    setShapSummary(txt);
  }, []);

  // ── Derived display metrics ───────────────────────────────────────────────
  const riskPct     = detectionResult ? (detectionResult.anomaly_risk_score * 100).toFixed(1) : '—';
  const rawScore    = detectionResult ? detectionResult.decision_score.toFixed(3) : '—';
  const statusCode  = detectionResult?.status ?? 'LOADING';
  const isCritical  = statusCode === 'CRITICAL_ANOMALY';
  const isWarning   = statusCode === 'MODERATE_WARNING';

  const statusLabel = isCritical ? 'CRITICAL ANOMALY' : isWarning ? 'MODERATE WARNING' : 'NORMAL HEALTHY';
  const scenarioBadge = isDamage ? 'DAMAGE · Pier Settlement' : 'BASELINE · Healthy';

  return (
    <div className="min-h-screen bg-canvas text-text-primary font-sans transition-colors duration-200">

      {/* ═══ TOP COMMAND BAR (Swiss Grid Header) ═════════════════════════════ */}
      <header className="border-b border-border-subtle bg-surface px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <div className="w-2.5 h-2.5 bg-signal-warning rounded-swiss" />
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-black tracking-[0.16em] uppercase text-text-primary">
                Bridge Health Monitor
              </span>
              <span className="w-px h-3 bg-border-strong hidden sm:inline-block" />
              <span className="font-mono text-[11px] text-text-secondary hidden sm:inline-block">
                Z24 Swiss Benchmark · 27ch · 100Hz
              </span>
            </div>
          </div>
        </div>

        {/* Global System Telemetry & Status Badges */}
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          {detectionResult && (
            <div className={`px-2.5 py-1 rounded-swiss border flex items-center gap-2 font-mono text-[11px] font-bold ${
              isCritical
                ? 'bg-signal-critical-subtle border-signal-critical text-signal-critical'
                : isWarning
                ? 'bg-signal-warning-subtle border-signal-warning text-signal-warning'
                : 'bg-signal-nominal-subtle border-signal-nominal text-signal-nominal'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${
                isCritical ? 'bg-signal-critical animate-swiss-pulse' : isWarning ? 'bg-signal-warning' : 'bg-signal-nominal'
              }`} />
              <span>{statusLabel}</span>
            </div>
          )}

          <div className="bg-subtle border border-border-subtle px-2.5 py-1 rounded-swiss font-mono text-[11px]">
            <span className="text-text-muted">SEG </span>
            <span className="font-bold text-text-primary">#{segmentId}</span>
          </div>

          <div className="bg-subtle border border-border-subtle px-2.5 py-1 rounded-swiss font-mono text-[11px] hidden sm:flex items-center gap-1.5">
            <span className="text-text-muted">API</span>
            <span className="font-bold text-signal-nominal">ONLINE</span>
          </div>

          {/* Swiss Minimal Theme Switcher */}
          <button
            onClick={toggleTheme}
            aria-label={`Switch to ${isDark ? 'light' : 'dark'} mode`}
            className="bg-subtle hover:bg-elevated text-text-secondary hover:text-text-primary border border-border-subtle p-1.5 rounded-swiss transition-colors focus-visible:ring-2 focus-visible:ring-signal-warning outline-none"
            title={`Switch to ${isDark ? 'light' : 'dark'} mode`}
          >
            {isDark ? <Sun className="w-3.5 h-3.5 text-signal-warning" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </header>

      {/* ═══ TAB NAVIGATION & GLOBAL SCENARIO SCRUBBER ═══════════════════════ */}
      <nav className="border-b border-border-subtle bg-surface px-4 lg:px-6 flex flex-wrap items-center justify-between gap-2 overflow-x-auto">
        <div className="flex items-center gap-0">
          {TABS.map(tab => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`py-2.5 px-4 text-[11px] font-bold tracking-[0.12em] uppercase border-b-2 transition-all whitespace-nowrap focus-visible:ring-2 focus-visible:ring-signal-warning outline-none ${
                  isActive
                    ? 'border-signal-warning text-signal-warning bg-subtle/50'
                    : 'border-transparent text-text-muted hover:text-text-secondary hover:bg-subtle/30'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </div>

        {/* Precision Scenario Controls */}
        <div className="flex items-center gap-2 py-1.5 ml-auto">
          <span className="text-[10px] font-bold tracking-[0.14em] uppercase text-text-muted hidden md:inline-block">
            Scenario:
          </span>
          <button
            onClick={() => setSegmentId(50)}
            className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-swiss transition-all focus-visible:ring-2 focus-visible:ring-signal-nominal outline-none ${
              !isDamage
                ? 'bg-signal-nominal text-white shadow-swiss'
                : 'bg-subtle text-text-secondary hover:bg-elevated border border-border-subtle'
            }`}
          >
            ▶ Baseline #50
          </button>
          <button
            onClick={() => setSegmentId(450)}
            className={`px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider rounded-swiss transition-all focus-visible:ring-2 focus-visible:ring-signal-critical outline-none ${
              isDamage
                ? 'bg-signal-critical text-white shadow-swiss'
                : 'bg-subtle text-text-secondary hover:bg-elevated border border-border-subtle'
            }`}
          >
            ⚠ Settlement #450
          </button>
          
          <div className="flex items-center gap-1.5 pl-1">
            <input
              type="range"
              min="0"
              max="1529"
              value={segmentId}
              onChange={e => setSegmentId(Number(e.target.value))}
              aria-label="Dataset Segment ID"
              className="w-20 sm:w-28 cursor-pointer"
            />
            <span className="font-mono text-[11px] text-text-secondary min-w-[42px] text-right font-medium">
              #{segmentId}
            </span>
          </div>
        </div>
      </nav>

      {/* ═══ MAIN WORKSPACE VIEWPORT ═════════════════════════════════════════ */}
      <main className="p-4 lg:p-6 max-w-[1600px] mx-auto">

        {/* ── MONITOR VIEW (Default High-Density Structural Overview) ───────── */}
        {activeTab === 'Monitor' && (
          <div className="flex flex-col gap-4">

            {/* Swiss Hero Status Strip */}
            <HeroStrip
              riskPct={riskPct}
              rawScore={rawScore}
              isCritical={isCritical}
              isWarning={isWarning}
              statusLabel={statusLabel}
              scenarioBadge={scenarioBadge}
              isDamage={isDamage}
              showPerfEval={showPerfEval}
              onTogglePerfEval={() => setShowPerfEval(prev => !prev)}
            />

            {/* Expandable ARIMA Performance Evaluation Panel */}
            {showPerfEval && (
              <PerformancePanel
                isDark={isDark}
                onClose={() => setShowPerfEval(false)}
              />
            )}

            {/* Two-Column Telemetry Waveform + SHAP Attribution Matrix */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div className="lg:col-span-2">
                <TelemetryChart
                  segmentId={segmentId}
                  channel={channel}
                  viewMode={viewMode}
                  onChannelChange={setChannel}
                  onViewModeChange={setViewMode}
                  isDamage={isDamage}
                  isDark={isDark}
                  compact
                />
              </div>
              <div className="lg:col-span-1">
                <ShapBar
                  segmentId={segmentId}
                  onShapSummary={handleShap}
                  isDamage={isDamage}
                  isDark={isDark}
                />
              </div>
            </div>

            {/* AI Inspector & RAG Advisory Console */}
            <AiChat
              segmentId={segmentId}
              anomalyScore={detectionResult?.decision_score ?? -0.42}
              shapSummary={shapSummary}
              topChannels={detectionResult?.top_affected_channels ?? [14, 15]}
              isDamage={isDamage}
              isDark={isDark}
            />

            {/* Invisible Detection Data Sync Engine */}
            <AnomalyGauge segmentId={segmentId} onDetectionResult={handleDetection} />
          </div>
        )}

        {/* ── TELEMETRY VIEW (Deep Signal & Channel Frequency Analysis) ─────── */}
        {activeTab === 'Telemetry' && (
          <div className="flex flex-col gap-4">
            <SectionHeader
              title="Vibration Telemetry Analysis"
              sub={`Segment #${segmentId} · ${isDamage ? 'Damage State (Settlement)' : 'Baseline Reference State'} · 100 Hz · 27 Accelerometers`}
              badge={isDamage ? 'PROGRESSIVE DAMAGE' : 'OPERATIONAL BASELINE'}
              badgeColor={isDamage ? 'var(--signal-critical)' : 'var(--signal-nominal)'}
            />
            <TelemetryChart
              segmentId={segmentId}
              channel={channel}
              viewMode={viewMode}
              onChannelChange={setChannel}
              onViewModeChange={setViewMode}
              isDamage={isDamage}
              isDark={isDark}
              tall
            />
            
            {/* 12-Channel Swiss Interactive Sensor Matrix */}
            <Panel title="Sensor Array Topology Matrix (Z24 Highway Bridge)">
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-px bg-border-subtle p-px">
                {CHANNELS.map(ch => {
                  const isSelected = ch === channel;
                  return (
                    <button
                      key={ch}
                      onClick={() => setChannel(ch)}
                      className={`p-2.5 text-left transition-colors focus-visible:ring-1 focus-visible:ring-signal-warning outline-none ${
                        isSelected
                          ? 'bg-subtle border-l-2 border-signal-warning'
                          : 'bg-surface hover:bg-subtle/60'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-mono text-xs font-bold ${
                          isSelected ? 'text-signal-warning' : 'text-text-primary'
                        }`}>
                          CH{String(ch).padStart(2,'0')}
                        </span>
                        {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-signal-warning" />}
                      </div>
                      <p className="text-[11px] text-text-secondary mt-1 font-medium truncate">
                        {CH_LABELS[ch]}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Panel>
          </div>
        )}

        {/* ── FORECAST VIEW (ARIMA Stiffness Horizon & Safety Boundaries) ──── */}
        {activeTab === 'Forecast' && (
          <div className="flex flex-col gap-4">
            <SectionHeader
              title="ARIMA Structural Stiffness Horizon"
              sub="ARIMA(1,1,0) · Sequential 1st Bending Mode Degradation · Critical Safety Limit: 3.50 Hz"
              badge={isDamage ? 'THRESHOLD BREACH FORECASTED' : 'TRAJECTORY STABLE'}
              badgeColor={isDamage ? 'var(--signal-warning)' : 'var(--signal-nominal)'}
            />
            <ForecastChart degrading={isDamage} isDark={isDark} tall />
            
            <Panel>
              <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border-subtle">
                <StatCell label="Forecasting Algorithm" value="ARIMA(1,1,0)" mono />
                <StatCell label="Critical Safety Limit" value="3.500 Hz" mono highlight="critical" />
                <StatCell label="Undamaged Reference Baseline" value="3.850 Hz" mono highlight="nominal" />
              </div>
            </Panel>
          </div>
        )}

        {/* ── SHAP VIEW (Explainable AI Attribution) ────────────────────────── */}
        {activeTab === 'SHAP' && (
          <div className="flex flex-col gap-4">
            <SectionHeader
              title="Explainable AI (XAI) Attribution"
              sub="TreeExplainer Diagnostics · Channel & Vibration Metric Attribution Impact"
              badge="MODEL TRANSPARENCY"
              badgeColor="var(--signal-info)"
            />
            <ShapBar
              segmentId={segmentId}
              onShapSummary={handleShap}
              isDamage={isDamage}
              isDark={isDark}
              tall
            />
            <Panel title="Diagnostic Interpretation Summary">
              <div className="p-4 bg-surface font-mono text-xs text-text-secondary leading-relaxed border-t border-border-subtle">
                {shapSummary || 'Perform evaluation on Monitor view to generate live SHAP telemetry breakdown.'}
              </div>
            </Panel>
          </div>
        )}

        {/* ── ADVISORY VIEW (RAG Knowledge Engine & Inspection Memo) ────────── */}
        {activeTab === 'Advisory' && (
          <div className="flex flex-col gap-4">
            <SectionHeader
              title="Civil Engineering Advisory & Inspection Intelligence"
              sub="ChromaDB Vector Store · 11 Z24 Progressive Damage Ground-Truth Logs · IRC-SP-35 / FHWA Guidelines"
              badge="RAG + LLM ADVISORY"
              badgeColor="var(--signal-info)"
            />
            <AiChat
              segmentId={segmentId}
              anomalyScore={detectionResult?.decision_score ?? -0.42}
              shapSummary={shapSummary}
              topChannels={detectionResult?.top_affected_channels ?? [14, 15]}
              isDamage={isDamage}
              isDark={isDark}
              fullHeight
            />
          </div>
        )}

      </main>
    </div>
  );
}

/* ─── Swiss Minimalist Subcomponents ────────────────────────────────────────── */

function HeroStrip({ riskPct, rawScore, isCritical, isWarning, statusLabel, scenarioBadge, isDamage, showPerfEval, onTogglePerfEval }) {
  const pct = parseFloat(riskPct) || 0;

  const riskColorClass = isCritical
    ? 'text-signal-critical'
    : isWarning
    ? 'text-signal-warning'
    : 'text-signal-nominal';

  const riskBarClass = isCritical
    ? 'bg-signal-critical'
    : isWarning
    ? 'bg-signal-warning'
    : 'bg-signal-nominal';

  const statusBgClass = isCritical
    ? 'bg-signal-critical text-white'
    : isWarning
    ? 'bg-signal-warning text-white'
    : 'bg-signal-nominal text-white';

  return (
    <div className="bg-surface border border-border-subtle p-5 lg:p-6 rounded-swiss shadow-swiss">
      <div className="flex flex-wrap items-end justify-between gap-6 lg:gap-10">
        
        {/* Core Metric 1: Structural Risk Index */}
        <div>
          <p className="text-[10px] font-black tracking-[0.16em] uppercase text-text-muted mb-1">
            Structural Risk Index
          </p>
          <div className="flex items-baseline">
            <span className={`text-5xl lg:text-6xl font-black tracking-tight font-tabular leading-none ${riskColorClass}`}>
              {riskPct}
            </span>
            <span className="text-2xl font-bold ml-1 text-text-muted">%</span>
          </div>
        </div>

        {/* Core Metric 2: Isolation Forest Score */}
        <div className="border-l border-border-subtle pl-6 hidden sm:block">
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-text-muted mb-1">
            IF Decision Score
          </p>
          <p className="font-mono text-2xl font-bold text-text-primary">
            {rawScore}
          </p>
          <p className={`text-[11px] mt-1 font-mono font-medium ${
            parseFloat(rawScore) < 0 ? 'text-signal-critical' : 'text-signal-nominal'
          }`}>
            {parseFloat(rawScore) < 0 ? '▼ Anomaly (< 0.00)' : '▲ Normal (≥ 0.00)'}
          </p>
        </div>

        {/* Core Metric 3: Active Benchmark Condition */}
        <div className="border-l border-border-subtle pl-6 hidden md:block">
          <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-text-muted mb-1">
            Active Dataset Condition
          </p>
          <p className={`font-mono text-sm font-bold ${
            isDamage ? 'text-signal-critical' : 'text-signal-nominal'
          }`}>
            {scenarioBadge}
          </p>
          <p className="text-[11px] text-text-secondary mt-1">
            {isDamage ? 'Physical damage introduced (20–95mm pier settlement)' : 'Undamaged reference baseline geometry'}
          </p>
        </div>

        {/* Big Status Badge + Performance Evaluation Toggle Button */}
        <div className="ml-auto flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onTogglePerfEval}
            aria-expanded={showPerfEval}
            className={`px-3.5 py-2.5 rounded-swiss border font-mono text-[11px] font-bold tracking-[0.08em] uppercase flex items-center gap-2 transition-all focus-visible:ring-2 focus-visible:ring-signal-info outline-none ${
              showPerfEval
                ? 'bg-signal-info-subtle border-signal-info text-signal-info shadow-swiss'
                : 'bg-subtle hover:bg-elevated border-border-strong text-text-primary shadow-swiss'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5 text-signal-info" />
            <span>Performance Evaluation</span>
            {showPerfEval ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>

          <div className={`px-4 py-2.5 rounded-swiss flex items-center gap-2.5 shadow-swiss ${statusBgClass}`}>
            <span className={`w-2 h-2 rounded-full bg-white ${isCritical ? 'animate-swiss-pulse' : ''}`} />
            <span className="text-xs font-black tracking-[0.1em] uppercase">
              {statusLabel}
            </span>
          </div>
        </div>
      </div>

      {/* Calibrated Swiss Risk Progress Scale */}
      <div className="mt-6 pt-4 border-t border-border-subtle">
        <div className="flex justify-between mb-1.5 text-[10px] font-mono text-text-muted">
          <span>0% (HEALTHY)</span>
          <span>20%</span>
          <span>40%</span>
          <span className="text-signal-warning font-bold">60% (ALERT THRESHOLD)</span>
          <span>80%</span>
          <span className="text-signal-critical font-bold">100% (CRITICAL)</span>
        </div>

        <div className="bg-inset border border-border-subtle h-2.5 w-full rounded-swiss relative overflow-hidden">
          <div
            className={`h-full transition-all duration-500 ease-out ${riskBarClass}`}
            style={{ width: `${Math.min(100, Math.max(2, pct))}%` }}
          />
          {/* Calibrated 60% Warning Threshold Hairline */}
          <div className="absolute top-0 bottom-0 left-[60%] w-px bg-signal-warning opacity-80" />
        </div>

        <div className="flex justify-between items-center mt-2 text-[10px] font-mono text-text-muted">
          <span>Model: Isolation Forest (200 Estimators)</span>
          <span>162 Extracted Dynamic Features</span>
        </div>
      </div>
    </div>
  );
}

function SectionHeader({ title, sub, badge, badgeColor }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-border-subtle">
      <div>
        <h2 className="text-xs font-black tracking-[0.14em] uppercase text-text-primary">
          {title}
        </h2>
        <p className="font-mono text-[11px] text-text-secondary mt-0.5">
          {sub}
        </p>
      </div>
      {badge && (
        <div
          className="border px-2.5 py-1 rounded-swiss font-mono text-[10px] font-bold tracking-[0.1em] uppercase"
          style={{ borderColor: badgeColor, color: badgeColor }}
        >
          {badge}
        </div>
      )}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div className="bg-surface border border-border-subtle rounded-swiss shadow-swiss overflow-hidden">
      {title && (
        <div className="px-4 py-2.5 border-b border-border-subtle bg-subtle/40">
          <span className="text-[10px] font-bold tracking-[0.12em] uppercase text-text-secondary">
            {title}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}

function StatCell({ label, value, mono, highlight }) {
  const colorClass = highlight === 'critical'
    ? 'text-signal-critical'
    : highlight === 'warning'
    ? 'text-signal-warning'
    : highlight === 'nominal'
    ? 'text-signal-nominal'
    : 'text-text-primary';

  return (
    <div className="p-4 bg-surface">
      <p className="text-[10px] font-bold tracking-[0.12em] uppercase text-text-muted mb-1">
        {label}
      </p>
      <p className={`text-base font-bold ${mono ? 'font-mono' : ''} ${colorClass}`}>
        {value}
      </p>
    </div>
  );
}
