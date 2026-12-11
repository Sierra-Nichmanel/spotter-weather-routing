
from rest_framework import serializers


class WeatherCheckpointSerializer(serializers.Serializer):
    number = serializers.IntegerField(required=False, allow_null=True)

    distance_miles = serializers.FloatField(min_value=0)

    coordinates = serializers.ListField(
        child=serializers.FloatField(),
        min_length=2,
        max_length=2,
    )

    elapsed_seconds = serializers.FloatField(min_value=0)
    arrival_at = serializers.DateTimeField()


class RouteGeometrySerializer(serializers.Serializer):
    type = serializers.ChoiceField(choices=["LineString"])

    coordinates = serializers.ListField(
        child=serializers.ListField(
            child=serializers.FloatField(),
            min_length=2,
            max_length=2,
        ),
        min_length=2,
    )


class WeatherRouteSerializer(serializers.Serializer):
    route_id = serializers.CharField()
    route_number = serializers.IntegerField()
    distance_miles = serializers.FloatField(min_value=0)
    duration_seconds = serializers.FloatField(min_value=0)

    geometry = RouteGeometrySerializer()

    checkpoints = WeatherCheckpointSerializer(many=True)


class WeatherAnalysisRequestSerializer(serializers.Serializer):
    departure_time = serializers.DateTimeField()
    load_weight_lb = serializers.FloatField(min_value=0)

    routes = WeatherRouteSerializer(
        many=True,
        allow_empty=False,
    )
