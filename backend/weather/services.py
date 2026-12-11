
from datetime import datetime, timezone
from bisect import bisect_right

import requests

from risk_engine.services import (
    RiskLevel,
    RISK_LABELS,
    calculate_checkpoint_risk,
    recommend_best_route,
)


OPEN_METEO_URL = "https://api.open-meteo.com/v1/forecast"
WEATHER_BATCH_SIZE = 50
SNOW_CM_TO_INCHES = 0.3937007874


class WeatherServiceError(Exception):
    pass


def _as_utc(value):
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace("Z", "+00:00"))

    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def _fetch_weather_batch(checkpoints):
    latitudes = ",".join(
        f"{checkpoint['coordinates'][1]:.5f}"
        for checkpoint in checkpoints
    )
    longitudes = ",".join(
        f"{checkpoint['coordinates'][0]:.5f}"
        for checkpoint in checkpoints
    )

    params = {
        "latitude": latitudes,
        "longitude": longitudes,
        "hourly": "wind_speed_10m,rain,snowfall",
        "wind_speed_unit": "mph",
        "precipitation_unit": "inch",
        "timezone": "UTC",
        "forecast_days": 7,
    }

    try:
        response = requests.get(
            OPEN_METEO_URL,
            params=params,
            timeout=30,
        )
        response.raise_for_status()
        data = response.json()
    except requests.RequestException as exc:
        raise WeatherServiceError(
            f"Unable to retrieve weather forecasts: {exc}"
        ) from exc
    except ValueError as exc:
        raise WeatherServiceError(
            "The weather provider returned an invalid response."
        ) from exc

    # Open-Meteo returns a list for multiple locations
    # and a single object when only one location is requested.
    if isinstance(data, dict):
        data = [data]

    if not isinstance(data, list) or len(data) != len(checkpoints):
        raise WeatherServiceError(
            "The weather provider returned an unexpected number of locations."
        )

    return data


def _interpolate_hourly_weather(hourly, arrival_at):
    times = hourly.get("time", [])
    winds = hourly.get("wind_speed_10m", [])
    rains = hourly.get("rain", [])
    snowfalls = hourly.get("snowfall", [])

    if not times:
        return None

    timestamps = [
        _as_utc(timestamp).timestamp()
        for timestamp in times
    ]

    target = _as_utc(arrival_at).timestamp()

    if target < timestamps[0] or target > timestamps[-1]:
        return None

    upper_index = bisect_right(timestamps, target)

    if upper_index == 0:
        lower_index = upper_index = 0
    elif upper_index >= len(timestamps):
        lower_index = upper_index = len(timestamps) - 1
    else:
        lower_index = upper_index - 1

    def interpolate(values):
        if not values:
            return None

        lower_value = values[lower_index]
        upper_value = values[upper_index]

        if lower_value is None or upper_value is None:
            return None

        if lower_index == upper_index:
            return float(lower_value)

        lower_time = timestamps[lower_index]
        upper_time = timestamps[upper_index]

        fraction = (target - lower_time) / (upper_time - lower_time)

        return float(lower_value) + (
            float(upper_value) - float(lower_value)
        ) * fraction

    wind = interpolate(winds)
    rain = interpolate(rains)
    snowfall_cm = interpolate(snowfalls)

    if wind is None or rain is None or snowfall_cm is None:
        return None

    return {
        "wind_mph": round(wind, 2),
        "rain_inches_per_hour": round(rain, 4),
        "snow_inches_per_hour": round(
            snowfall_cm * SNOW_CM_TO_INCHES,
            4,
        ),
    }



def _coerce_risk_level(value):
    if isinstance(value, str):
        normalized = value.strip().lower()

        for level, label in RISK_LABELS.items():
            if str(label).strip().lower() == normalized:
                return RiskLevel(level)

        try:
            return RiskLevel[value.strip().upper()]
        except KeyError:
            raise ValueError(f"Unknown risk level: {value}")

    return RiskLevel(value)


def _risk_label(risk_level):
    return RISK_LABELS[_coerce_risk_level(risk_level)]



def _analyze_route(route, weather_by_checkpoint, load_weight_lb):
    analyzed_checkpoints = []
    previous_distance = 0.0

    severe_miles = 0.0
    high_miles = 0.0
    no_travel_miles = 0.0
    weighted_risk_total = 0.0
    analyzed_miles = 0.0

    for index, checkpoint in enumerate(route["checkpoints"]):
        segment_miles = max(
            0.0,
            checkpoint["distance_miles"] - previous_distance,
        )
        previous_distance = checkpoint["distance_miles"]

        weather = weather_by_checkpoint[index]

        checkpoint_result = {
            **checkpoint,
            "segment_miles": round(segment_miles, 2),
            "weather": weather,
        }

        if weather is None:
            checkpoint_result.update({
                "forecast_available": False,
                "risk_level": "Unavailable",
                "risk_score": None,
                "is_no_travel": False,
                "conditions": {},
            })
            analyzed_checkpoints.append(checkpoint_result)
            continue

        risk = calculate_checkpoint_risk(
            wind_mph=weather["wind_mph"],
            rain_inches_per_hour=weather["rain_inches_per_hour"],
            snow_inches_per_hour=weather["snow_inches_per_hour"],
            load_weight_lb=load_weight_lb,
        )

        level = _coerce_risk_level(risk["risk_level"])
        score = float(risk["risk_score"])

        checkpoint_result.update({
            "forecast_available": True,
            "risk_level": _risk_label(level),
            "risk_score": score,
            "is_no_travel": bool(risk["is_no_travel"]),
            "conditions": risk["conditions"],
        })

        analyzed_checkpoints.append(checkpoint_result)

        analyzed_miles += segment_miles
        weighted_risk_total += score * segment_miles

        if level == RiskLevel.SEVERE:
            severe_miles += segment_miles
        elif level == RiskLevel.HIGH:
            high_miles += segment_miles
        elif level == RiskLevel.NO_TRAVEL:
            no_travel_miles += segment_miles

    coverage = (
        analyzed_miles / route["distance_miles"] * 100
        if route["distance_miles"] > 0
        else 0
    )

    average_risk = (
        weighted_risk_total / analyzed_miles
        if analyzed_miles > 0
        else None
    )

    return {
        **route,
        "checkpoints": analyzed_checkpoints,
        "risk_summary": {
            "severe_miles": round(severe_miles, 2),
            "high_miles": round(high_miles, 2),
            "no_travel_miles": round(no_travel_miles, 2),
            "average_risk": (
                round(average_risk, 2)
                if average_risk is not None
                else None
            ),
            "forecast_coverage_percent": round(coverage, 1),
            "analyzed_miles": round(analyzed_miles, 2),
        },
    }


def analyze_routes_weather(routes, load_weight_lb):
    flattened_checkpoints = []
    route_checkpoint_indexes = []

    for route in routes:
        indexes = []

        for checkpoint in route["checkpoints"]:
            indexes.append(len(flattened_checkpoints))
            flattened_checkpoints.append(checkpoint)

        route_checkpoint_indexes.append(indexes)

    weather_results = [None] * len(flattened_checkpoints)

    for start in range(0, len(flattened_checkpoints), WEATHER_BATCH_SIZE):
        batch = flattened_checkpoints[
            start:start + WEATHER_BATCH_SIZE
        ]

        batch_results = _fetch_weather_batch(batch)

        for offset, result in enumerate(batch_results):
            hourly = result.get("hourly", {})
            checkpoint = batch[offset]

            weather_results[start + offset] = (
                _interpolate_hourly_weather(
                    hourly,
                    checkpoint["arrival_at"],
                )
            )

    analyzed_routes = []

    for route, indexes in zip(routes, route_checkpoint_indexes):
        route_weather = [
            weather_results[index]
            for index in indexes
        ]

        analyzed_routes.append(
            _analyze_route(
                route,
                route_weather,
                load_weight_lb,
            )
        )

    # A route with incomplete forecast coverage should not
    # be presented as a fully evaluated recommendation.
    eligible_routes = [
        route
        for route in analyzed_routes
        if route["risk_summary"]["forecast_coverage_percent"] >= 99.9
    ]

    recommended_route_id = None

    if eligible_routes:
        recommendations = recommend_best_route([
            {
                "route_id": route["route_id"],
                "duration_seconds": route["duration_seconds"],
                **route["risk_summary"],
            }
            for route in eligible_routes
        ])
        recommended_route_id = (
    recommendations[0]["route_id"]
    if recommendations
    else None
)

    return {
        "routes": analyzed_routes,
        "recommended_route_id": recommended_route_id,
        "recommendation_available": recommended_route_id is not None,
   }
