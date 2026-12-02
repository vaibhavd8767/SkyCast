from django.urls import path

from .views import health, search, weather

urlpatterns = [
    path("health/", health, name="health"),
    path("search/", search, name="search"),
    path("weather/", weather, name="weather"),
]
