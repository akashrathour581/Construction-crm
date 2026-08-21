from django.urls import path

from .views import BidReportsView, CrmHomeView, CrmReportsView, DashboardView

urlpatterns = [
    path("dashboard/", DashboardView.as_view(), name="dashboard"),
    path("crm/home/", CrmHomeView.as_view(), name="crm-home"),
    path("reports/crm/", CrmReportsView.as_view(), name="crm-reports"),
    path("reports/bidding/", BidReportsView.as_view(), name="bid-reports"),
]
