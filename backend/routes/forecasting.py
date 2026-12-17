"""
Forecasting API Routes for Structural Stiffness Degradation.
Runs ARIMA time-series modeling on modal frequencies and projects threshold breach horizons.
"""
from fastapi import APIRouter, Query
from src.forecast import forecast_stiffness_trend
import numpy as np

router = APIRouter()

@router.get("/")
def get_forecast(
    steps: int = Query(10, ge=3, le=30, description="Steps ahead to forecast"),
    degrading: bool = Query(True, description="Simulate progressive degradation vs stable baseline")
):
    """
    Returns ARIMA historical sequence, future forecast trajectory, and safety breach checks.
    """
    if degrading:
        # Declining dominant frequencies across progressive damage scenarios
        history = [3.85, 3.84, 3.82, 3.80, 3.76, 3.73, 3.68, 3.62, 3.56]
    else:
        # Stable baseline under normal operational traffic
        history = [3.85, 3.86, 3.84, 3.85, 3.83, 3.86, 3.85, 3.84, 3.85]
        
    res = forecast_stiffness_trend(
        np.array(history),
        order=(1, 1, 0),
        steps=steps,
        critical_threshold_hz=3.50
    )
    
    # Format unified chart data for Recharts
    chart_data = []
    for i, h in enumerate(history):
        chart_data.append({
            "step": f"T-{len(history) - 1 - i}",
            "historical": float(round(h, 3)),
            "forecast": None,
            "lower_bound": None,
            "upper_bound": None
        })
        
    for j in range(steps):
        chart_data.append({
            "step": f"T+{j + 1}",
            "historical": None,
            "forecast": round(res["mean_forecast"][j], 3),
            "lower_bound": round(res["lower_bound"][j], 3),
            "upper_bound": round(res["upper_bound"][j], 3)
        })
        
    return {
        "chart_data": chart_data,
        "critical_threshold_hz": res["critical_threshold_hz"],
        "breach_predicted": res["breach_predicted"],
        "steps_to_breach": res["steps_to_breach"],
        "summary": (
            f"Threshold breach (< 3.50 Hz) predicted at step T+{res['steps_to_breach']}. Immediate bearing/pier inspection advised."
            if res["breach_predicted"]
            else "Stiffness frequency remains stable above 3.50 Hz safety threshold."
        )
    }


@router.get("/evaluation")
def get_forecast_evaluation():
    """
    Computes in-sample one-step-ahead ARIMA(1,1,0) performance metrics (MAE, RMSE, MAPE, phi_1, drift)
    and actual-vs-fitted series across the active Z24 degradation stages (T-6 to T-0).
    """
    history = np.array([3.85, 3.84, 3.82, 3.80, 3.76, 3.73, 3.68, 3.62, 3.56], dtype=float)
    stages = [f"T-{len(history) - 1 - i}" for i in range(len(history))]
    diffs = np.diff(history)  # 8 differences (T-7 to T-0)

    # Least-squares AR(1) coefficient on first differences: phi_1 = sum(d_t * d_{t-1}) / sum(d_{t-1}^2)
    phi_1 = float(np.dot(diffs[1:], diffs[:-1]) / np.dot(diffs[:-1], diffs[:-1]))
    mean_drift = float(np.mean(diffs))

    step_breakdown = []
    abs_errors = []
    sq_errors = []
    apes = []

    for idx in range(2, len(history)):
        actual = float(history[idx])
        fitted = float(history[idx - 1] + phi_1 * (history[idx - 1] - history[idx - 2]))
        err = actual - fitted
        abs_err = abs(err)
        sq_err = err ** 2
        ape = (abs_err / actual) * 100.0

        abs_errors.append(abs_err)
        sq_errors.append(sq_err)
        apes.append(ape)

        step_breakdown.append({
            "step": stages[idx],
            "actual_hz": round(actual, 4),
            "fitted_hz": round(fitted, 4),
            "error_hz": round(err, 4),
            "abs_error_hz": round(abs_err, 4),
            "ape_percent": round(ape, 3),
        })

    mae = float(np.mean(abs_errors))
    rmse = float(np.sqrt(np.mean(sq_errors)))
    mape = float(np.mean(apes))

    return {
        "model": "ARIMA(1,1,0)",
        "evaluation_window": "T-6 to T-0 (N = 7 active damage steps)",
        "phi_1": round(phi_1, 4),
        "mean_drift_hz": round(mean_drift, 4),
        "mae_hz": round(mae, 4),
        "rmse_hz": round(rmse, 4),
        "mape_percent": round(mape, 3),
        "step_breakdown": step_breakdown,
    }
