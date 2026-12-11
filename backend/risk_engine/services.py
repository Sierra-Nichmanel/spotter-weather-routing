
from enum import IntEnum


class RiskLevel(IntEnum):
    LOW = 0
    MODERATE = 1
    HIGH = 2
    SEVERE = 3
    NO_TRAVEL = 4


RISK_LABELS = {
    RiskLevel.LOW: "Low",
    RiskLevel.MODERATE: "Moderate",
    RiskLevel.HIGH: "High",
    RiskLevel.SEVERE: "Severe",
    RiskLevel.NO_TRAVEL: "No Travel",
}


def classify_threshold(value, thresholds):
    """
    Thresholds are ordered as:
    (upper_limit, risk_level).
    The final entry must have upper_limit=None.
    """
    for upper_limit, level in thresholds:
        if upper_limit is None or value < upper_limit:
            return level

    return RiskLevel.LOW


def classify_wind(wind_mph):
    return classify_threshold(
        wind_mph,
        [
            (25, RiskLevel.LOW),
            (35, RiskLevel.MODERATE),
            (45, RiskLevel.HIGH),
            (55, RiskLevel.SEVERE),
            (None, RiskLevel.NO_TRAVEL),
        ],
    )



def classify_rain(rain_inches_per_hour):
    if rain_inches_per_hour < 0.10:
        return RiskLevel.LOW
    if rain_inches_per_hour < 0.25:
        return RiskLevel.MODERATE
    if rain_inches_per_hour < 0.50:
        return RiskLevel.HIGH
    if rain_inches_per_hour <= 1.00:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def classify_snow(snow_inches_per_hour):
    if snow_inches_per_hour < 0.5:
        return RiskLevel.LOW
    if snow_inches_per_hour < 1.0:
        return RiskLevel.MODERATE
    if snow_inches_per_hour < 2.0:
        return RiskLevel.HIGH
    if snow_inches_per_hour <= 3.0:
        return RiskLevel.SEVERE
    return RiskLevel.NO_TRAVEL


def calculate_checkpoint_risk(
    wind_mph,
    rain_inches_per_hour,
    snow_inches_per_hour,
    load_weight_lb,
):
    values = {
        "wind_mph": wind_mph,
        "rain_inches_per_hour": rain_inches_per_hour,
        "snow_inches_per_hour": snow_inches_per_hour,
        "load_weight_lb": load_weight_lb,
    }

    for name, value in values.items():
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise ValueError(f"{name} must be a valid number.")

        if value < 0:
            raise ValueError(f"{name} cannot be negative.")

    wind_risk = classify_wind(wind_mph)
    rain_risk = classify_rain(rain_inches_per_hour)
    snow_risk = classify_snow(snow_inches_per_hour)

    weather_risk = max(wind_risk, rain_risk, snow_risk)

    # Apply the assessment's additional wind/load rules.
    if wind_mph >= 55:
        weather_risk = RiskLevel.NO_TRAVEL

    elif wind_mph >= 45 and load_weight_lb > 30000:
        weather_risk = RiskLevel.NO_TRAVEL

    elif wind_mph >= 35 and wind_mph < 45 and load_weight_lb > 40000:
        weather_risk = max(weather_risk, RiskLevel.SEVERE)

    return {
        "risk_level": RISK_LABELS[weather_risk],
        "risk_score": int(weather_risk),
        "is_no_travel": weather_risk == RiskLevel.NO_TRAVEL,
        "conditions": {
            "wind": RISK_LABELS[wind_risk],
            "rain": RISK_LABELS[rain_risk],
            "snow": RISK_LABELS[snow_risk],
        },
    }



def recommend_best_route(routes):
    if not routes:
        return []

    return sorted(
        routes,
        key=lambda route: (
            route.get("no_travel_miles", 0),
            route.get("severe_miles", 0),
            route.get("high_miles", 0),
            (
                route.get("average_risk")
                if route.get("average_risk") is not None
                else float("inf")
            ),
            route.get("duration_seconds", float("inf")),
        ),
    )