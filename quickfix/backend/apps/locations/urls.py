from django.urls import path

from . import views

urlpatterns = [
    path("locations/regions/", views.RegionListView.as_view(), name="region-list"),
    path("locations/nearest-region/", views.NearestRegionView.as_view(), name="nearest-region"),
]
