from django.contrib import admin

from .models import Interaction, Opportunity, Proposal, Task


@admin.register(Opportunity)
class OpportunityAdmin(admin.ModelAdmin):
    list_display = ("name", "company", "status", "priority", "bid_due_date", "assigned_to")
    list_filter = ("status", "priority", "is_archived")
    search_fields = ("name", "company__name", "location")
    autocomplete_fields = ("company", "primary_contact")
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by", "last_interaction_at")


@admin.register(Interaction)
class InteractionAdmin(admin.ModelAdmin):
    list_display = ("occurred_at", "interaction_type", "subject", "company", "logged_by")
    list_filter = ("interaction_type", "is_system_generated")
    search_fields = ("subject", "notes", "company__name")
    date_hierarchy = "occurred_at"
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by")


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):
    list_display = ("title", "module", "assigned_to", "due_date", "priority", "status")
    list_filter = ("module", "status", "priority", "task_type")
    search_fields = ("title", "description")
    date_hierarchy = "due_date"
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by", "completed_at", "completed_by")


@admin.register(Proposal)
class ProposalAdmin(admin.ModelAdmin):
    list_display = ("opportunity", "amount", "sent_date", "outcome", "decided_on")
    list_filter = ("outcome",)
    search_fields = ("opportunity__name",)
    date_hierarchy = "sent_date"
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by")
