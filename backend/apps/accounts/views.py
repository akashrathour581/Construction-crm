"""Authentication endpoints, matching the contract the SPA already speaks."""

from __future__ import annotations

import logging

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.mail import send_mail
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from apps.core.models import AuditLog, record_audit
from apps.core.pagination import LargePagination
from apps.core.permissions import RequiresCapability

from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    UserAdminSerializer,
    UserSerializer,
    UserSummarySerializer,
)

logger = logging.getLogger(__name__)
User = get_user_model()


class LoginView(APIView):
    """`POST /api/auth/login/` → `{ access, refresh, user }`."""

    permission_classes = [AllowAny]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        user = result["user"]
        user.last_login_at = timezone.now()
        user.save(update_fields=["last_login_at"])

        return Response(
            {
                "access": result["access"],
                "refresh": result["refresh"],
                "user": UserSerializer(user).data,
            }
        )


class RefreshView(TokenRefreshView):
    """
    `POST /api/auth/token/refresh/`.

    SimpleJWT with rotation enabled returns a fresh refresh token too, which the client's
    interceptor stores — see `ROTATE_REFRESH_TOKENS` in settings.
    """

    permission_classes = [AllowAny]


class LogoutView(APIView):
    """Blacklists the refresh token so it cannot be replayed after sign-out."""

    permission_classes = [AllowAny]

    def post(self, request):
        refresh = request.data.get("refresh")
        if refresh:
            try:
                RefreshToken(refresh).blacklist()
            except TokenError:
                # Already expired or blacklisted — signing out must never fail loudly.
                logger.debug("Logout received an unusable refresh token.")
        return Response({"detail": "Signed out."})


class MeView(APIView):
    """`GET`/`PATCH /api/auth/me/` — the signed-in user's own profile."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class ChangePasswordView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        record_audit(
            actor=user,
            action=AuditLog.Action.UPDATED,
            obj=user,
            summary="Changed own password",
            request=request,
        )
        return Response({"detail": "New password has been saved."})


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = serializer.save()

        if result is not None:
            link = (
                f"{settings.FRONTEND_BASE_URL}/reset-password"
                f"?uid={result['uid']}&token={result['token']}"
            )
            send_mail(
                subject="Reset your ForgeCRM password",
                message=(
                    "A password reset was requested for your account.\n\n"
                    f"Open this link to choose a new password:\n{link}\n\n"
                    "If you did not request this, you can ignore this email."
                ),
                from_email=settings.DEFAULT_FROM_EMAIL,
                recipient_list=[result["user"].email],
                fail_silently=True,
            )

        # Same response whether or not the address exists.
        return Response({"detail": "Password reset e-mail has been sent."})


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        record_audit(
            actor=None,
            action=AuditLog.Action.UPDATED,
            obj=user,
            summary="Password reset via emailed link",
            request=request,
        )
        return Response({"detail": "Password has been reset with the new password."})


class UserViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Staff directory used by every owner/assignee picker.

    Listing colleagues is safe for any signed-in user; **changing** a user or a role is
    gated behind `users:manage` on the write actions below.
    """

    queryset = User.objects.all()
    permission_classes = [IsAuthenticated]
    pagination_class = LargePagination
    search_fields = ["first_name", "last_name", "email", "job_title"]
    filterset_fields = ["role", "status"]
    ordering_fields = ["first_name", "last_name", "role", "date_joined"]
    ordering = ["first_name", "last_name"]

    def get_serializer_class(self):
        if self.action in {"list", "retrieve"}:
            return UserSerializer
        return UserAdminSerializer

    @action(
        detail=True,
        methods=["patch"],
        permission_classes=[IsAuthenticated, RequiresCapability.of("users:manage")],
    )
    def manage(self, request, pk=None):
        """Change another user's role, status or details."""
        user = self.get_object()
        serializer = UserAdminSerializer(user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)

        previous_role = user.role
        serializer.save()

        if previous_role != user.role:
            record_audit(
                actor=request.user,
                action=AuditLog.Action.STATUS_CHANGED,
                obj=user,
                summary=f"Role changed from {previous_role} to {user.role}",
                changes={"role": {"from": previous_role, "to": user.role}},
                request=request,
            )
        return Response(serializer.data)

    @action(detail=False, methods=["get"], url_path="options")
    def options_list(self, request):
        """Lightweight list for select inputs — no pagination, no extra fields."""
        users = self.filter_queryset(self.get_queryset())
        return Response(UserSummarySerializer(users, many=True).data)

    @action(
        detail=True,
        methods=["post"],
        permission_classes=[IsAuthenticated, RequiresCapability.of("users:manage")],
    )
    def set_active(self, request, pk=None):
        """Deactivate or reactivate an account without deleting its history."""
        user = self.get_object()
        user.is_active = bool(request.data.get("is_active", True))
        user.status = User.Status.ACTIVE if user.is_active else User.Status.INACTIVE
        user.save(update_fields=["is_active", "status"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.STATUS_CHANGED,
            obj=user,
            summary=f"Account {'activated' if user.is_active else 'deactivated'}",
            request=request,
        )
        return Response(UserAdminSerializer(user).data)
