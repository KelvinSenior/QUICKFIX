from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("pro/offerings", views.ProOfferingViewSet, basename="pro-offering")

urlpatterns = [
    path("categories/", views.CategoryListView.as_view(), name="category-list"),
    path("categories/<slug:slug>/", views.CategoryDetailView.as_view(), name="category-detail"),
    path("services/", views.ServiceListView.as_view(), name="service-list"),
    path("offerings/<uuid:pk>/", views.OfferingDetailView.as_view(), name="offering-detail"),
    path("search/", views.SearchView.as_view(), name="search"),
    path("home/", views.HomeView.as_view(), name="home"),
    path(
        "pro/offerings/<uuid:offering_id>/photos/",
        views.ProOfferingPhotoListView.as_view(),
        name="pro-offering-photos",
    ),
    path(
        "pro/offerings/<uuid:offering_id>/photos/<uuid:pk>/",
        views.ProOfferingPhotoDetailView.as_view(),
        name="pro-offering-photo",
    ),
    *router.urls,
]
