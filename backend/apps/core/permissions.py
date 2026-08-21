"""
Role-based authorisation.

This module is the single source of truth for what each role may do. The frontend has a
mirror of this matrix so it can hide buttons, but **the decision that matters is made
here** — every write endpoint and every sensitive field is checked server-side.

Capabilities are `"{resource}:{action}"` strings. Rules support wildcards on either side
(`"*:view"`, `"bidders:*"`, `"*:*"`), plus an explicit deny list that always wins — that
is what lets Viewer hold `*:view` without also gaining `financial:view`.
"""

from __future__ import annotations

from typing import Iterable

from rest_framework.permissions import SAFE_METHODS, BasePermission

# --------------------------------------------------------------------------- roles
ROLE_OWNER = "Owner"
ROLE_ADMIN = "Admin"
ROLE_OPS_COORDINATOR = "Operations Coordinator"
ROLE_PROJECT_MANAGER = "Project Manager"
ROLE_PRECON_MANAGER = "Preconstruction Manager"
ROLE_PRECON_COORDINATOR = "Preconstruction Coordinator"
ROLE_ESTIMATOR = "Estimator"
ROLE_VIEWER = "Viewer"

ROLE_CHOICES = [
    (ROLE_OWNER, "Owner"),
    (ROLE_ADMIN, "Admin"),
    (ROLE_OPS_COORDINATOR, "Operations Coordinator"),
    (ROLE_PROJECT_MANAGER, "Project Manager"),
    (ROLE_PRECON_MANAGER, "Preconstruction Manager"),
    (ROLE_PRECON_COORDINATOR, "Preconstruction Coordinator"),
    (ROLE_ESTIMATOR, "Estimator"),
    (ROLE_VIEWER, "Viewer"),
]

ROLE_DESCRIPTIONS = {
    ROLE_OWNER: "Full access including roles and grants.",
    ROLE_ADMIN: "Full access except changing role definitions.",
    ROLE_OPS_COORDINATOR: "Runs the directory, interactions and task queue. No financials.",
    ROLE_PROJECT_MANAGER: "Owns projects and delivery, with financial visibility.",
    ROLE_PRECON_MANAGER: "Owns preconstruction, bidding and proposals end to end.",
    ROLE_PRECON_COORDINATOR: "Runs subcontractor outreach and the call queue. No financials.",
    ROLE_ESTIMATOR: "Owns estimates, proposals and bid packages.",
    ROLE_VIEWER: "Read-only. No financial or confidential information.",
}

# ---------------------------------------------------------------------- vocabulary
RESOURCES = (
    "dashboard",
    "companies",
    "contacts",
    "opportunities",
    "interactions",
    "tasks",
    "proposals",
    "projects",
    "packages",
    "bidders",
    "reports",
    "notifications",
)

ACTIONS = ("view", "create", "edit", "archive")

#: Cross-cutting capabilities that are not plain CRUD on a resource.
SPECIAL_CAPABILITIES = (
    "financial:view",
    "confidential:view",
    "users:manage",
    "roles:manage",
    "data:export",
)

ALL_CAPABILITIES = tuple(
    f"{resource}:{action}" for resource in RESOURCES for action in ACTIONS
) + SPECIAL_CAPABILITIES


# ------------------------------------------------------------------- role matrix
#: `allow` grants, `deny` revokes. Deny always wins, which keeps broad wildcards safe.
#:
#: Two conventions worth knowing when revising this:
#:   * Editing is granted widely; **archiving a shared directory record** is not — the
#:     directory is administered by Owner, Admin and Operations, because removing a
#:     company affects every other user's work.
#:   * A role gets `resource:*` (including archive) for the records it genuinely owns:
#:     bidders and packages for preconstruction, proposals for estimating, and so on.
ROLE_RULES: dict[str, dict[str, tuple[str, ...]]] = {
    ROLE_OWNER: {"allow": ("*:*",), "deny": ()},
    ROLE_ADMIN: {"allow": ("*:*",), "deny": ("roles:manage",)},
    ROLE_OPS_COORDINATOR: {
        "allow": (
            "*:view",
            "companies:*",
            "contacts:*",
            "interactions:*",
            "tasks:*",
            "notifications:*",
            "opportunities:create",
            "opportunities:edit",
        ),
        "deny": ("financial:view", "confidential:view", "roles:manage", "users:manage"),
    },
    ROLE_PROJECT_MANAGER: {
        "allow": (
            "*:view",
            "projects:*",
            "packages:*",
            "tasks:*",
            "interactions:*",
            "companies:create",
            "companies:edit",
            "contacts:create",
            "contacts:edit",
            "opportunities:create",
            "opportunities:edit",
            "financial:view",
            "data:export",
        ),
        "deny": ("roles:manage", "users:manage"),
    },
    ROLE_PRECON_MANAGER: {
        "allow": (
            "*:view",
            "projects:*",
            "packages:*",
            "bidders:*",
            "proposals:*",
            "opportunities:create",
            "opportunities:edit",
            "tasks:*",
            "interactions:*",
            "companies:create",
            "companies:edit",
            "contacts:create",
            "contacts:edit",
            "financial:view",
            "confidential:view",
            "data:export",
        ),
        "deny": ("roles:manage", "users:manage"),
    },
    ROLE_PRECON_COORDINATOR: {
        "allow": (
            "*:view",
            "bidders:*",
            "packages:*",
            "tasks:*",
            "interactions:*",
            "contacts:create",
            "contacts:edit",
            "companies:create",
            "companies:edit",
        ),
        "deny": ("financial:view", "confidential:view", "roles:manage", "users:manage"),
    },
    ROLE_ESTIMATOR: {
        "allow": (
            "*:view",
            "proposals:*",
            "packages:*",
            "projects:create",
            "projects:edit",
            "opportunities:create",
            "opportunities:edit",
            "tasks:*",
            "interactions:*",
            "financial:view",
        ),
        "deny": ("roles:manage", "users:manage", "confidential:view"),
    },
    ROLE_VIEWER: {
        "allow": ("*:view",),
        "deny": ("financial:view", "confidential:view", "data:export", "roles:manage", "users:manage"),
    },
}

#: Roles allowed to see other people's task queues and team-wide dashboards.
TEAM_VISIBILITY_ROLES = frozenset(
    {
        ROLE_OWNER,
        ROLE_ADMIN,
        ROLE_OPS_COORDINATOR,
        ROLE_PROJECT_MANAGER,
        ROLE_PRECON_MANAGER,
    }
)


def _matches(rule: str, capability: str) -> bool:
    rule_resource, _, rule_action = rule.partition(":")
    resource, _, action = capability.partition(":")
    return (rule_resource in {"*", resource}) and (rule_action in {"*", action})


def has_capability(user, capability: str) -> bool:
    """True when `user`'s role grants `capability`. Anonymous users always fail."""
    if user is None or not getattr(user, "is_authenticated", False):
        return False
    if not getattr(user, "is_active", False):
        return False

    # Django superusers bypass the matrix so a locked-out system stays recoverable.
    if getattr(user, "is_superuser", False):
        return True

    rules = ROLE_RULES.get(getattr(user, "role", ""), None)
    if rules is None:
        return False

    if any(_matches(rule, capability) for rule in rules["deny"]):
        return False
    return any(_matches(rule, capability) for rule in rules["allow"])


def capabilities_for_role(role: str) -> list[str]:
    """Flat list of everything a role can do — used by `/api/auth/me/` and the UI."""
    return [
        capability
        for capability in ALL_CAPABILITIES
        if any(_matches(rule, capability) for rule in ROLE_RULES.get(role, {}).get("allow", ()))
        and not any(_matches(rule, capability) for rule in ROLE_RULES.get(role, {}).get("deny", ()))
    ]


def can_view_financials(user) -> bool:
    return has_capability(user, "financial:view")


def can_view_confidential(user) -> bool:
    return has_capability(user, "confidential:view")


def can_view_team(user) -> bool:
    if getattr(user, "is_superuser", False):
        return True
    return getattr(user, "role", None) in TEAM_VISIBILITY_ROLES


# ------------------------------------------------------------ DRF permission class
#: Maps a ViewSet action to the capability action it needs.
DEFAULT_ACTION_MAP = {
    "list": "view",
    "retrieve": "view",
    "create": "create",
    "update": "edit",
    "partial_update": "edit",
    "destroy": "archive",
    "archive": "archive",
    "restore": "archive",
}


class CapabilityPermission(BasePermission):
    """
    Capability check driven by the view.

    A view only has to declare `resource = "companies"`; this derives the capability from
    the action. Anything unusual is declared explicitly:

        resource = "bidders"
        capability_overrides = {"record_bid": "bidders:edit"}

    Custom `@action` methods that are not in the map fall back to `view` for safe methods
    and `edit` for everything else, so a new action is never accidentally public.
    """

    message = "Your role does not allow this action."

    def has_permission(self, request, view) -> bool:
        capability = self._capability_for(request, view)
        if capability is None:
            return True
        return has_capability(request.user, capability)

    def has_object_permission(self, request, view, obj) -> bool:
        return self.has_permission(request, view)

    @staticmethod
    def _capability_for(request, view) -> str | None:
        overrides = getattr(view, "capability_overrides", {}) or {}
        action = getattr(view, "action", None)

        if action in overrides:
            return overrides[action]

        resource = getattr(view, "resource", None)
        if not resource:
            return None

        if action in DEFAULT_ACTION_MAP:
            return f"{resource}:{DEFAULT_ACTION_MAP[action]}"

        # Unmapped custom action: read-only verbs need view, anything else needs edit.
        suffix = "view" if request.method in SAFE_METHODS else "edit"
        return f"{resource}:{suffix}"


class RequiresCapability(BasePermission):
    """
    Standalone capability gate for plain APIViews.

        permission_classes = [IsAuthenticated, RequiresCapability.of("reports:view")]
    """

    capability = ""

    @classmethod
    def of(cls, capability: str) -> type[BasePermission]:
        return type(
            f"RequiresCapability_{capability.replace(':', '_')}",
            (cls,),
            {"capability": capability},
        )

    def has_permission(self, request, view) -> bool:
        return has_capability(request.user, self.capability)


class ReadOnly(BasePermission):
    """Allows safe methods only. Combine with others to build read-only endpoints."""

    def has_permission(self, request, view) -> bool:
        return request.method in SAFE_METHODS


def assert_capabilities(user, capabilities: Iterable[str]) -> bool:
    """True only when the user holds every capability given."""
    return all(has_capability(user, capability) for capability in capabilities)
