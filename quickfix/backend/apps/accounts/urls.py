from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf/", views.CsrfCookieView.as_view(), name="auth-csrf"),
    path(
        "auth/register/customer/",
        views.RegisterCustomerView.as_view(),
        name="auth-register-customer",
    ),
    path(
        "auth/register/professional/",
        views.RegisterProfessionalView.as_view(),
        name="auth-register-professional",
    ),
    path("auth/login/", views.LoginView.as_view(), name="auth-login"),
    path("auth/refresh/", views.RefreshView.as_view(), name="auth-refresh"),
    path("auth/logout/", views.LogoutView.as_view(), name="auth-logout"),
    path("auth/password/change/", views.PasswordChangeView.as_view(), name="auth-password-change"),
    path(
        "auth/password/reset/",
        views.PasswordResetRequestView.as_view(),
        name="auth-password-reset",
    ),
    path(
        "auth/password/reset/confirm/",
        views.PasswordResetConfirmView.as_view(),
        name="auth-password-reset-confirm",
    ),
    path("me/", views.MeView.as_view(), name="me"),
]
