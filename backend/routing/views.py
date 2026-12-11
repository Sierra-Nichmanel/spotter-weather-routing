
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from .serializers import RouteRequestSerializer
from .services import get_route_options, MapboxServiceError

@api_view(["POST"])
@permission_classes([AllowAny])
def generate_routes(request):
    serializer = RouteRequestSerializer(data=request.data)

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
        result = get_route_options(
            origin=values["origin"],
            destination=values["destination"],
            departure_time=values["departure_time"],
            load_weight_lb=values["load_weight_lb"],
            interval_miles=values["checkpoint_interval_miles"],
        )

        return Response({
            "success": True,
            "data": result,
        })

    except MapboxServiceError as exc:
        return Response(
            {
                "success": False,
                "message": str(exc),
            },
            status=status.HTTP_502_BAD_GATEWAY,
        )