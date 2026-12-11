
import math
import requests

from datetime import timedelta
from django.conf import settings

MAPBOX_BASE_URL = "https://api.mapbox.com"

class MapboxServiceError(Exception):
    pass

def get_mapbox_token():
    token = getattr(settings, "MAPBOX_ACCESS_TOKEN", None)

    if not token:
        raise MapboxServiceError(
            "Mapbox access token is not configured on the backend."
        )

    return token

def geocode_location(location):
    token = get_mapbox_token()

    url = f"{MAPBOX_BASE_URL}/geocoding/v5/mapbox.places/{requests.utils.quote(location)}.json"

    try:
        response = requests.get(
            url,
            params={
                "access_token": token,
                "limit": 1,
                "types": "place,locality,postcode,address",
            },
            timeout=20,
        )
        response.raise_for_status()
        data = response.json()

    except requests.RequestException as exc:
        raise MapboxServiceError(
            f"Could not geocode '{location}': {exc}"
        ) from exc

    features = data.get("features", [])

    if not features:
        raise MapboxServiceError(
            f"Could not find a location matching '{location}'."
        )

    feature = features[0]

    return {
        "name": feature.get("place_name", location),
        "coordinates": feature["center"],
    }

def haversine_distance_miles(point_a, point_b):
    lon1, lat1 = point_a
    lon2, lat2 = point_b

    earth_radius_miles = 3958.7613

    lat1 = math.radians(lat1)
    lat2 = math.radians(lat2)

    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1)
        * math.cos(lat2)
        * math.sin(delta_lon / 2) ** 2
    )

    return earth_radius_miles * 2 * math.atan2(
        math.sqrt(a),
        math.sqrt(1 - a),
    )

def interpolate_coordinate(start, end, fraction):
    return [
        start[0] + (end[0] - start[0]) * fraction,
        start[1] + (end[1] - start[1]) * fraction,
    ]

def build_route_segments(route):
    """
    Convert Mapbox route steps into small geometry segments.

    Each segment receives a proportional share of its step's
    estimated duration. This allows us to estimate checkpoint
    arrival times along the route.
    """
    segments = []
    cumulative_distance = 0.0
    cumulative_duration = 0.0

    for leg in route.get("legs", []):
        for step in leg.get("steps", []):
            coordinates = step.get("geometry", {}).get("coordinates", [])

            if len(coordinates) < 2:
                continue

            distances = [
                haversine_distance_miles(
                    coordinates[index],
                    coordinates[index + 1],
                )
                for index in range(len(coordinates) - 1)
            ]

            geometry_distance = sum(distances)

            if geometry_distance <= 0:
                continue

            step_duration = float(step.get("duration", 0))

            for index, distance in enumerate(distances):
                fraction_of_step = distance / geometry_distance

                segment_duration = (
                    step_duration * fraction_of_step
                )

                segments.append({
                    "start": coordinates[index],
                    "end": coordinates[index + 1],
                    "distance_miles": distance,
                    "duration_seconds": segment_duration,
                    "start_distance_miles": cumulative_distance,
                    "start_duration_seconds": cumulative_duration,
                })

                cumulative_distance += distance
                cumulative_duration += segment_duration

    return segments, cumulative_distance, cumulative_duration

def calculate_checkpoints(
    route,
    departure_time,
    interval_miles,
):
    segments, total_distance, total_duration = build_route_segments(route)

    if not segments or total_distance <= 0:
        raise MapboxServiceError(
            "Mapbox returned a route without usable step geometry."
        )

    targets = []
    distance = float(interval_miles)

    while distance < total_distance:
        targets.append(distance)
        distance += float(interval_miles)

    # Always include the destination as the final checkpoint.
    targets.append(total_distance)

    checkpoints = []

    for checkpoint_number, target_distance in enumerate(targets, start=1):
        segment = next(
            (
                item for item in segments
                if item["start_distance_miles"]
                <= target_distance
                <= (
                    item["start_distance_miles"]
                    + item["distance_miles"]
                )
            ),
            segments[-1],
        )

        segment_start = segment["start_distance_miles"]
        segment_distance = segment["distance_miles"]

        fraction = (
            (target_distance - segment_start) / segment_distance
        )

        fraction = max(0.0, min(1.0, fraction))

        coordinates = interpolate_coordinate(
            segment["start"],
            segment["end"],
            fraction,
        )

        elapsed_seconds = (
            segment["start_duration_seconds"]
            + segment["duration_seconds"] * fraction
        )

        arrival_time = departure_time + timedelta(
            seconds=elapsed_seconds
        )

        checkpoints.append({
            "checkpoint_number": checkpoint_number,
            "distance_miles": round(target_distance, 2),
            "coordinates": [
                round(coordinates[0], 6),
                round(coordinates[1], 6),
            ],
            "elapsed_seconds": round(elapsed_seconds),
            "arrival_at": arrival_time.isoformat(),
        })

    return checkpoints, total_distance, total_duration

def get_route_options(
    origin,
    destination,
    departure_time,
    load_weight_lb,
    interval_miles,
):
    origin_data = geocode_location(origin)
    destination_data = geocode_location(destination)

    origin_coordinates = origin_data["coordinates"]
    destination_coordinates = destination_data["coordinates"]

    coordinates = (
        f"{origin_coordinates[0]},{origin_coordinates[1]};"
        f"{destination_coordinates[0]},{destination_coordinates[1]}"
    )

    url = (
        f"{MAPBOX_BASE_URL}/directions/v5/"
        f"mapbox/driving/{coordinates}"
    )

    try:
        response = requests.get(
            url,
            params={
                "access_token": get_mapbox_token(),
                "alternatives": "true",
                "geometries": "geojson",
                "overview": "full",
                "steps": "true",
                "language": "en",
            },
            timeout=30,
        )

        response.raise_for_status()
        data = response.json()

    except requests.RequestException as exc:
        raise MapboxServiceError(
            f"Mapbox Directions request failed: {exc}"
        ) from exc

    if data.get("code") != "Ok" or not data.get("routes"):
        raise MapboxServiceError(
            data.get("message", "Mapbox could not calculate this journey.")
        )

    routes = []

    for index, route in enumerate(data["routes"], start=1):
        checkpoints, distance, duration = calculate_checkpoints(
            route,
            departure_time,
            interval_miles,
        )

        routes.append({
            "route_id": f"route_{index}",
            "route_number": index,
            "distance_miles": round(distance, 2),
            "duration_seconds": round(duration),
            "duration_hours": round(duration / 3600, 2),
            "estimated_arrival": (
                departure_time + timedelta(seconds=duration)
            ).isoformat(),
            "geometry": route["geometry"],
            "weight_name": route.get("weight_name"),
            "checkpoints": checkpoints,
        })

    return {
        "origin": origin_data,
        "destination": destination_data,
        "departure_time": departure_time.isoformat(),
        "load_weight_lb": load_weight_lb,
        "checkpoint_interval_miles": interval_miles,
        "routes": routes,
    }