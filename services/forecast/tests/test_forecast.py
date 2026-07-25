import pytest
from forecast.model import deadline_risk, exponential_smoothing, moving_average


def test_moving_average_returns_bounded_explainable_points() -> None:
    points = moving_average([100, 110, 90, 105], window=3, horizon=2)
    assert len(points) == 2
    assert points[0].lower <= points[0].value <= points[0].upper
    assert 0 <= points[0].confidence <= 1


def test_exponential_smoothing_validates_alpha() -> None:
    assert exponential_smoothing([10, 20], 0.5, 2) == [15, 15]
    with pytest.raises(ValueError):
        exponential_smoothing([10], 0, 1)


def test_deadline_risk_increases_with_stale_data_and_missing_capacity() -> None:
    low = deadline_risk(100, 80, 5, 0)
    high = deadline_risk(40, 80, 300, 0.5)
    assert high > low
