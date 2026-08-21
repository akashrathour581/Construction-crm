from django.contrib import admin

from .models import Bidder, BidderActivity, BiddingProject, DeclineReason, Package


class PackageInline(admin.TabularInline):
    model = Package
    extra = 0
    fields = ("name", "trade", "due_date", "sort_order")
    show_change_link = True


@admin.register(BiddingProject)
class BiddingProjectAdmin(admin.ModelAdmin):
    list_display = ("name", "project_number", "client", "bid_due_date", "status", "precon_owner")
    list_filter = ("status", "is_archived")
    search_fields = ("name", "project_number", "client__name")
    inlines = [PackageInline]
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by")


@admin.register(Package)
class PackageAdmin(admin.ModelAdmin):
    list_display = ("name", "project", "trade", "due_date", "sort_order")
    list_filter = ("trade", "is_archived")
    search_fields = ("name", "project__name")


@admin.register(Bidder)
class BidderAdmin(admin.ModelAdmin):
    list_display = ("company", "package", "status", "outreach_attempts", "expected_bid_date", "owner")
    list_filter = ("status", "is_archived")
    search_fields = ("company__name", "package__name", "package__project__name")
    readonly_fields = (
        "outreach_attempts",
        "last_interaction_at",
        "bid_received_at",
        "bid_received_by",
        "created_at",
        "updated_at",
    )


@admin.register(BidderActivity)
class BidderActivityAdmin(admin.ModelAdmin):
    list_display = ("occurred_at", "bidder", "activity_type", "outcome", "logged_by")
    list_filter = ("activity_type", "outcome", "is_system_generated")
    search_fields = ("bidder__company__name", "notes")
    date_hierarchy = "occurred_at"


@admin.register(DeclineReason)
class DeclineReasonAdmin(admin.ModelAdmin):
    list_display = ("name", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
