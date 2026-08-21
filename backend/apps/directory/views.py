from __future__ import annotations

from django.db.models import Count, Q
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.core.mixins import BusinessViewSet
from apps.core.pagination import LargePagination

from .models import Company, Contact, Trade
from .serializers import (
    CompanyOptionSerializer,
    CompanySerializer,
    ContactSerializer,
    DirectoryEntrySerializer,
    TradeSerializer,
)


class TradeViewSet(viewsets.ReadOnlyModelViewSet):
    """Trade lookup list, used by package and subcontractor pickers."""

    queryset = Trade.objects.filter(is_active=True)
    serializer_class = TradeSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = LargePagination
    search_fields = ["name"]
    ordering = ["sort_order", "name"]


class CompanyViewSet(BusinessViewSet):
    resource = "companies"
    serializer_class = CompanySerializer
    search_fields = ["name", "email", "phone", "city", "state", "notes"]
    filterset_fields = {
        "company_type": ["exact", "in"],
        "relationship": ["exact", "in"],
        "is_active": ["exact"],
        "city": ["exact", "icontains"],
        "state": ["exact"],
        "owner": ["exact"],
        "prequalified": ["exact"],
        "trades": ["exact"],
    }
    ordering_fields = ["name", "company_type", "relationship", "last_interaction_at", "created_at"]
    ordering = ["name"]
    audit_label = "company"

    def get_queryset(self):
        queryset = (
            Company.objects.select_related("owner", "created_by", "archived_by")
            .prefetch_related("trades", "contacts")
            .annotate(contact_count=Count("contacts", filter=Q(contacts__is_archived=False)))
        )
        self.queryset = queryset
        return super().get_queryset()

    def get_serializer_context(self):
        from apps.core.permissions import can_view_confidential

        context = super().get_serializer_context()
        context["can_view_confidential"] = can_view_confidential(self.request.user)
        return context

    @action(detail=False, methods=["get"])
    def options(self, request):
        """Unpaginated list for select inputs, honouring the same filters."""
        companies = self.filter_queryset(self.get_queryset()).order_by("name")
        return Response(CompanyOptionSerializer(companies, many=True).data)


class ContactViewSet(BusinessViewSet):
    resource = "contacts"
    serializer_class = ContactSerializer
    search_fields = ["first_name", "last_name", "email", "phone", "job_title", "company__name"]
    filterset_fields = {
        "company": ["exact"],
        "is_active": ["exact"],
        "is_primary": ["exact"],
        "owner": ["exact"],
        "company__company_type": ["exact"],
    }
    ordering_fields = ["first_name", "last_name", "job_title", "last_interaction_at", "created_at"]
    ordering = ["first_name", "last_name"]
    audit_label = "contact"

    def get_queryset(self):
        self.queryset = Contact.objects.select_related(
            "company", "owner", "created_by", "archived_by"
        )
        return super().get_queryset()


class DirectoryViewSet(viewsets.ViewSet):
    """
    The unified directory (Module 2.2 / 15).

    Companies and contacts are merged in one paginated, searchable list so users have a
    single place to look someone up regardless of which half of the product they are in.
    """

    permission_classes = [IsAuthenticated]

    def list(self, request):
        search = (request.query_params.get("search") or "").strip()
        kinds = [k for k in (request.query_params.get("kinds") or "").split(",") if k]
        entries: list[dict] = []

        if not kinds or "company" in kinds:
            companies = Company.objects.select_related("owner").prefetch_related("trades")
            if search:
                companies = companies.filter(
                    Q(name__icontains=search)
                    | Q(email__icontains=search)
                    | Q(phone__icontains=search)
                    | Q(city__icontains=search)
                )
            entries.extend(
                {
                    "id": f"company:{company.pk}",
                    "record_id": str(company.pk),
                    "kind": "company",
                    "name": company.name,
                    "subtitle": company.company_type,
                    "organisation": None,
                    "email": company.email,
                    "phone": company.phone,
                    "location": company.location,
                    "tags": [trade.name for trade in company.trades.all()],
                    "status": company.relationship,
                    "href": f"/companies/{company.pk}",
                    "last_interaction_at": company.last_interaction_at,
                }
                for company in companies[:500]
            )

        if not kinds or "contact" in kinds:
            contacts = Contact.objects.select_related("company")
            if search:
                contacts = contacts.filter(
                    Q(first_name__icontains=search)
                    | Q(last_name__icontains=search)
                    | Q(email__icontains=search)
                    | Q(phone__icontains=search)
                    | Q(company__name__icontains=search)
                )
            entries.extend(
                {
                    "id": f"contact:{contact.pk}",
                    "record_id": str(contact.pk),
                    "kind": "contact",
                    "name": contact.full_name,
                    "subtitle": contact.job_title or "Contact",
                    "organisation": contact.company.name,
                    "email": contact.email,
                    "phone": contact.phone or contact.mobile,
                    "location": contact.company.location,
                    "tags": ["Primary contact"] if contact.is_primary else [],
                    "status": "Active" if contact.is_active else "Inactive",
                    "href": f"/contacts/{contact.pk}",
                    "last_interaction_at": contact.last_interaction_at,
                }
                for contact in contacts[:500]
            )

        entries.sort(key=lambda entry: entry["name"].lower())

        page_size = min(int(request.query_params.get("page_size", 25)), 200)
        page = max(int(request.query_params.get("page", 1)), 1)
        start = (page - 1) * page_size
        window = entries[start : start + page_size]

        return Response(
            {
                "count": len(entries),
                "next": f"?page={page + 1}" if start + page_size < len(entries) else None,
                "previous": f"?page={page - 1}" if page > 1 else None,
                "results": DirectoryEntrySerializer(window, many=True).data,
            }
        )

    @action(detail=False, methods=["get"])
    def search(self, request):
        """
        Global search for the header. Returns a short mixed list across the directory,
        opportunities and bidding projects.
        """
        term = (request.query_params.get("search") or "").strip()
        if len(term) < 2:
            return Response([])

        results: list[dict] = []

        for company in Company.objects.filter(name__icontains=term)[:5]:
            results.append(
                {
                    "id": f"company:{company.pk}",
                    "kind": "company",
                    "title": company.name,
                    "subtitle": company.company_type,
                    "href": f"/companies/{company.pk}",
                }
            )

        for contact in Contact.objects.select_related("company").filter(
            Q(first_name__icontains=term) | Q(last_name__icontains=term)
        )[:5]:
            results.append(
                {
                    "id": f"contact:{contact.pk}",
                    "kind": "contact",
                    "title": contact.full_name,
                    "subtitle": f"{contact.job_title} · {contact.company.name}".strip(" ·"),
                    "href": f"/contacts/{contact.pk}",
                }
            )

        # Imported lazily so the directory app does not depend on the CRM app at import
        # time — they are wired together only where a feature genuinely spans both.
        from apps.crm.models import Opportunity

        for opportunity in Opportunity.objects.select_related("company").filter(
            name__icontains=term
        )[:5]:
            results.append(
                {
                    "id": f"opportunity:{opportunity.pk}",
                    "kind": "opportunity",
                    "title": opportunity.name,
                    "subtitle": f"{opportunity.status} · {opportunity.company.name}",
                    "href": f"/opportunities/{opportunity.pk}",
                }
            )

        return Response(results)
