"""Small, validated Django proxy to the Open-Meteo forecast and geocoding APIs."""
from concurrent.futures import ThreadPoolExecutor

import requests
from django.http import JsonResponse
from django.views.decorators.http import require_GET

OPEN_METEO = "https://api.open-meteo.com/v1/forecast"
GEOCODING = "https://geocoding-api.open-meteo.com/v1/search"
TIMEOUT = (3.05, 12)
WEATHER_PARAMS = {
    "current": "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m",
    "hourly": "temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,uv_index",
    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset,uv_index_max",
    "forecast_days": 7,
    "timezone": "auto",
    "wind_speed_unit": "kmh",
}


@require_GET
def health(_request):
    return JsonResponse({"status": "ok", "service": "Good Outside Weather API"})


@require_GET
def search(request):
    query = request.GET.get("q", "").strip()
    if len(query) < 2 or len(query) > 100:
        return JsonResponse({"error": "Enter a place name between 2 and 100 characters."}, status=400)
    try:
        result = requests.get(GEOCODING, params={"name": query, "count": 7, "language": "en", "format": "json"}, timeout=TIMEOUT)
        result.raise_for_status()
        data = result.json()
        return JsonResponse({"results": data.get("results", [])})
    except (requests.RequestException, ValueError):
        return JsonResponse({"error": "Location search is temporarily unavailable. Try again shortly."}, status=502)


@require_GET
def weather(request):
    try:
        latitude = float(request.GET.get("latitude", ""))
        longitude = float(request.GET.get("longitude", ""))
    except (TypeError, ValueError):
        return JsonResponse({"error": "Provide valid latitude and longitude coordinates."}, status=400)
    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        return JsonResponse({"error": "Coordinates are outside the valid latitude or longitude range."}, status=400)
    units = request.GET.get("unit", "celsius")
    if units not in ("celsius", "fahrenheit"):
        return JsonResponse({"error": "Temperature unit must be celsius or fahrenheit."}, status=400)
    params = {**WEATHER_PARAMS, "latitude": latitude, "longitude": longitude, "temperature_unit": units}
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            forecast_future = pool.submit(requests.get, OPEN_METEO, params=params, timeout=TIMEOUT)
            air_future = pool.submit(requests.get, "https://air-quality-api.open-meteo.com/v1/air-quality", params={"latitude": latitude, "longitude": longitude, "current": "us_aqi,european_aqi,pm2_5,pm10", "timezone": "auto"}, timeout=TIMEOUT)
            forecast = forecast_future.result()
            forecast.raise_for_status()
            data = forecast.json()
            air = air_future.result()
            if air.ok:
                data["air_quality"] = air.json().get("current", {})
        return JsonResponse(data)
    except (requests.RequestException, ValueError):
        return JsonResponse({"error": "Live weather is temporarily unavailable. Try again shortly."}, status=502)
