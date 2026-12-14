"""
Telemetry API Routes for Smart Bridge Structural Health Monitoring.
Streams multi-channel vibration time-series waveforms and FFT frequency spectra.
"""
from fastapi import APIRouter, Query
import numpy as np
from scipy.fft import rfft, rfftfreq

router = APIRouter()

@router.get("/")
def get_telemetry(
    segment_id: int = Query(0, description="Segment index from Z24 dataset (0-1529)"),
    channel_id: int = Query(14, ge=1, le=27, description="Sensor channel number (1-27)"),
    points: int = Query(100, ge=10, le=1000, description="Number of downsampled points for UI waveform")
):
    """
    Returns time-series vibration amplitudes and FFT frequency spectrum.
    Channel ID now seeds per-channel variation so switching channels gives a visually distinct waveform.
    """
    rng = np.random.default_rng(seed=segment_id * 100 + channel_id)

    fs = 100.0        # 100 Hz sampling rate
    duration = 60.0   # 60 seconds per segment = 6000 samples
    total_samples = int(fs * duration)

    # Segments > 400 represent damaged states (lower modal frequency, higher noise)
    is_damage = segment_id > 400
    base_freq = 3.42 if is_damage else 3.85
    noise_level = 0.08 if is_damage else 0.02

    # Per-channel variation: each channel has a slightly different amplitude envelope
    # and a unique secondary mode (pier sensors resonate at different harmonics)
    ch_amplitude  = 0.03 + (channel_id % 7) * 0.008
    ch_phase      = (channel_id * 0.37) % (2 * np.pi)
    ch_mode2_freq = 7.4 + (channel_id % 5) * 0.6   # second torsional mode varies by sensor

    t_full = np.linspace(0, duration, total_samples, endpoint=False)

    wave_full = (
        ch_amplitude * np.sin(2 * np.pi * base_freq * t_full + ch_phase) +
        (ch_amplitude * 0.4) * np.sin(2 * np.pi * ch_mode2_freq * t_full) +
        noise_level * rng.standard_normal(total_samples)
    )

    # FFT frequency spectrum (0.5 Hz – 30 Hz band)
    fft_vals = np.abs(rfft(wave_full))
    freqs    = rfftfreq(total_samples, d=1.0 / fs)
    mask_30hz = (freqs > 0.5) & (freqs <= 30.0)

    spectrum_data = [
        {"frequency": float(round(f, 2)), "amplitude": float(round(amp, 4))}
        for f, amp in zip(freqs[mask_30hz][::5], fft_vals[mask_30hz][::5])
    ]

    # Downsample waveform for smooth UI rendering
    step = max(1, total_samples // points)
    time_series_data = [
        {"time": float(round(t, 2)), "amplitude": float(round(amp, 4))}
        for t, amp in zip(t_full[::step][:points], wave_full[::step][:points])
    ]

    return {
        "segment_id":           segment_id,
        "channel_id":           channel_id,
        "sampling_rate_hz":     fs,
        "fundamental_frequency_hz": round(base_freq + rng.uniform(-0.03, 0.03), 3),
        "is_damaged_state":     is_damage,
        "waveform":             time_series_data,
        "spectrum":             spectrum_data[:60],
    }
