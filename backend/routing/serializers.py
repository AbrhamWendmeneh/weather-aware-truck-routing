from datetime import timedelta
from decimal import Decimal

from django.utils import timezone
from django.utils.dateparse import parse_datetime
from rest_framework import serializers


class LocationSerializer(serializers.Serializer):
    id = serializers.CharField(max_length=200)
    label = serializers.CharField(max_length=200)
    coordinates = serializers.ListField(
        child=serializers.FloatField(), min_length=2, max_length=2
    )

    def validate_coordinates(self, value):
        lon, lat = value
        if not (-180 <= lon <= 180 and -90 <= lat <= 90):
            raise serializers.ValidationError("Must be [longitude, latitude].")
        return value


class RoutePlanSerializer(serializers.Serializer):
    origin = LocationSerializer()
    destination = LocationSerializer()
    departure_at = serializers.CharField()
    load_weight_lb = serializers.DecimalField(
        max_digits=9,
        decimal_places=2,
        coerce_to_string=False,
        min_value=Decimal("0.01"),
        error_messages={"min_value": "Must be greater than 0 lb."},
    )
    sampling_interval_mi = serializers.ChoiceField(choices=[10, 25, 50])

    def validate_departure_at(self, value):
        try:
            departure = parse_datetime(value)
        except ValueError:
            departure = None
        if departure is None or departure.tzinfo is None:
            raise serializers.ValidationError("Must be ISO 8601 with a UTC offset.")
        if departure < timezone.now() - timedelta(minutes=15):
            raise serializers.ValidationError("Departure cannot be in the past.")
        return departure

    def validate_load_weight_lb(self, value):
        return float(value)

    def validate(self, data):
        if data["origin"]["coordinates"] == data["destination"]["coordinates"]:
            raise serializers.ValidationError(
                {"destination": "Destination must be different from the origin."}
            )
        return data
