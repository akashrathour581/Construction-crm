"""
Current-user middleware.

Audit attribution ("created by", "archived by") belongs on the model layer, but models
have no access to the request. This stashes the authenticated user in a context variable
for the duration of the request so `AuthoredModel.save()` can pick it up without every
view having to pass it down by hand.
"""

from __future__ import annotations

from contextvars import ContextVar
from typing import Callable

_current_user: ContextVar = ContextVar("current_user", default=None)


def get_current_user():
    """The user handling the current request, or None outside a request (e.g. Celery)."""
    return _current_user.get()


def bind_current_user(user) -> None:
    """
    Re-bind the audit user once DRF has authenticated the request.

    Middleware runs before DRF's authentication, so at that point `request.user` is still
    anonymous for token-authenticated calls. Views call this from `initial()`; the
    middleware's own reset still restores the previous value when the request ends.
    """
    _current_user.set(user)


class CurrentUserMiddleware:
    def __init__(self, get_response: Callable) -> None:
        self.get_response = get_response

    def __call__(self, request):
        # DRF authenticates lazily, so `request.user` here is the session user only.
        # `AuthoredModel` re-reads this at save time, by which point DRF has run.
        token = _current_user.set(getattr(request, "user", None))
        try:
            return self.get_response(request)
        finally:
            _current_user.reset(token)


class set_current_user:  # noqa: N801 - used as a context manager, not a class API
    """
    Explicitly scope the audit user, for management commands and Celery tasks.

        with set_current_user(user):
            company.save()
    """

    def __init__(self, user) -> None:
        self.user = user
        self._token = None

    def __enter__(self):
        self._token = _current_user.set(self.user)
        return self.user

    def __exit__(self, *_exc) -> None:
        if self._token is not None:
            _current_user.reset(self._token)
