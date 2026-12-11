
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from .serializers import WeatherAnalysisRequestSerializer
from .services import analyze_routes_weather, WeatherServiceError


@api_view(["POST"])
@permission_classes([AllowAny])
def analyze_weather(request):
    serializer = WeatherAnalysisRequestSerializer(data=request.data)

    if not serializer.is_valid():
        return Response(
            {
                "success": False,
                "errors": serializer.errors,
            },
            status=status.HTTP_400_BAD_REQUEST,
        )

    values = serializer.validated_data

    try:
        result = analyze_routes_weather(
            routes=values["routes"],
            load_weight_lb=values["load_weight_lb"],
        )

        return Response({
            "success": True,
            "data": result,
        })

    except WeatherServiceError as exc:
        return Response(
            {
                "success": False,
                "message": str(exc),
            },
            status=status.HTTP_502_BAD_GATEWAY,
       )
