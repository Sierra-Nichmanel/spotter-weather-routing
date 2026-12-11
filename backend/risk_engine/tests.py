
from django.test import SimpleTestCase

from .services import (
    calculate_checkpoint_risk,
    recommend_best_route,
)


class RiskEngineTests(SimpleTestCase):

    def test_wind_no_travel_at_55_mph(self):
        result = calculate_checkpoint_risk(55, 0, 0, 10000)
        self.assertEqual(result["risk_level"], "No Travel")

    def test_heavy_load_wind_rule(self):
        result = calculate_checkpoint_risk(45, 0, 0, 31000)
        self.assertEqual(result["risk_level"], "No Travel")

    def test_heavy_load_severe_rule(self):
        result = calculate_checkpoint_risk(40, 0, 0, 41000)
        self.assertEqual(result["risk_level"], "Severe")

    def test_exactly_30000_lb_does_not_trigger_rule(self):
        result = calculate_checkpoint_risk(45, 0, 0, 30000)
        self.assertEqual(result["risk_level"], "Severe")

    def test_severe_rain(self):
        result = calculate_checkpoint_risk(10, 0.75, 0, 10000)
        self.assertEqual(result["risk_level"], "Severe")

    def test_no_travel_rain(self):
        result = calculate_checkpoint_risk(10, 1.01, 0, 10000)
        self.assertEqual(result["risk_level"], "No Travel")

    def test_negative_weather_values_rejected(self):
        with self.assertRaises(ValueError):
            calculate_checkpoint_risk(-5, 0, 0, 10000)

    def test_route_recommendation_priority(self):
        routes = [
            {
                "name": "Route A",
                "severe_miles": 10,
                "high_miles": 0,
                "average_risk": 1,
                "duration_seconds": 1000,
            },
            {
                "name": "Route B",
                "severe_miles": 0,
                "high_miles": 20,
                "average_risk": 2,
                "duration_seconds": 2000,
            },
            {
                "name": "Route C",
                "severe_miles": 0,
                "high_miles": 10,
                "average_risk": 2,
                "duration_seconds": 3000,
            },
        ]

        result = recommend_best_route(routes)

        self.assertEqual(result[0]["name"], "Route C")
