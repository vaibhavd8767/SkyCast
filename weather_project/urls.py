from django.urls import path

from weather_api.views import health, search, weather

urlpatterns = [
    path("api/health/", health, name="health"),
    path("api/search/", search, name="search"),
    path("api/weather/", weather, name="weather"),
]
