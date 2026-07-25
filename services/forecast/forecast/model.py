from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class ForecastPoint:
    value: float
    lower: float
    upper: float
    confidence: float


def moving_average(values: list[float], window: int, horizon: int) -> list[ForecastPoint]:
    if not values:
        raise ValueError("values cannot be empty")
    if window < 1 or horizon < 1:
        raise ValueError("window and horizon must be positive")
    history = list(values)
    output: list[ForecastPoint] = []
    for _ in range(horizon):
        sample = history[-window:]
        estimate = sum(sample) / len(sample)
        spread = max(sample) - min(sample) if len(sample) > 1 else abs(estimate) * 0.1
        output.append(
            ForecastPoint(
                value=estimate,
                lower=max(0, estimate - spread / 2),
                upper=estimate + spread / 2,
                confidence=max(0.4, 1 - spread / max(1, abs(estimate)) / 2),
            )
        )
        history.append(estimate)
    return output


def exponential_smoothing(values: list[float], alpha: float, horizon: int) -> list[float]:
    if not values:
        raise ValueError("values cannot be empty")
    if not 0 < alpha <= 1:
        raise ValueError("alpha must be in (0, 1]")
    level = values[0]
    for value in values[1:]:
        level = alpha * value + (1 - alpha) * level
    return [level] * horizon


def deadline_risk(
    available_minutes: float,
    required_minutes: float,
    telemetry_age_seconds: float,
    faulted_resource_fraction: float,
) -> float:
    capacity_risk = max(0, required_minutes - available_minutes) / max(1, required_minutes)
    freshness_risk = min(1, telemetry_age_seconds / 300)
    return min(1, 0.6 * capacity_risk + 0.25 * freshness_risk + 0.15 * faulted_resource_fraction)
