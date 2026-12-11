from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("pro/service-areas", views.ProServiceAreaViewSet, basename="pro-service-area")
router.register(
    "admin/verifications", views.AdminVerificationViewSet, basename="admin-verification"
)

urlpatterns = [
    path(
        "professionals/<slug:slug>/",
        views.PublicProfessionalView.as_view(),
        name="professional-detail",
    ),
    path("pro/profile/", views.ProProfileView.as_view(), name="pro-profile"),
    path("pro/profile/photo/", views.ProProfilePhotoView.as_view(), name="pro-profile-photo"),
    path("pro/verification/", views.ProVerificationView.as_view(), name="pro-verification"),
    path(
        "admin/verifications/<uuid:verification_id>/documents/<uuid:pk>/",
        views.AdminVerificationDocumentView.as_view(),
        name="admin-verification-document",
    ),
    *router.urls,
]
