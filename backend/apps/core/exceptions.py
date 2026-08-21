"""
API error shaping.

The frontend's `api/errors.ts` understands DRF's native shapes — `{"detail": ...}` and
`{"field": ["..."]}` — so this handler keeps them and only adds what is missing: a stable
`code`, and a readable message for the errors DRF renders as bare strings.
"""

from __future__ import annotations

import logging

from django.core.exceptions import PermissionDenied as DjangoPermissionDenied
from django.db import IntegrityError
from django.http import Http404
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler as drf_exception_handler

logger = logging.getLogger(__name__)


def api_exception_handler(exc, context):
    response = drf_exception_handler(exc, context)

    if response is not None:
        if isinstance(response.data, dict) and "code" not in response.data:
            code = getattr(exc, "default_code", None) or _code_for_status(response.status_code)
            response.data["code"] = code
        return response

    # Anything DRF does not recognise: convert the few we can classify, and let genuine
    # server errors bubble so they are logged and reported rather than silently masked.
    if isinstance(exc, Http404):
        return Response(
            {"detail": "Not found.", "code": "not_found"}, status=status.HTTP_404_NOT_FOUND
        )

    if isinstance(exc, DjangoPermissionDenied):
        return Response(
            {"detail": "You do not have permission to perform this action.", "code": "permission_denied"},
            status=status.HTTP_403_FORBIDDEN,
        )

    if isinstance(exc, IntegrityError):
        logger.warning("Integrity error on %s: %s", context.get("view"), exc)
        return Response(
            {
                "detail": "That change conflicts with an existing record.",
                "code": "integrity_error",
            },
            status=status.HTTP_409_CONFLICT,
        )

    return None


def _code_for_status(status_code: int) -> str:
    return {
        400: "invalid",
        401: "not_authenticated",
        403: "permission_denied",
        404: "not_found",
        405: "method_not_allowed",
        409: "conflict",
        429: "throttled",
    }.get(status_code, "error")
