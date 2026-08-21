"""
Celery application.

Used for the scheduled work the CRM needs: follow-up reminders, overdue sweeps and the
daily digest. In development `CELERY_TASK_ALWAYS_EAGER` runs tasks inline so no broker
is required.
"""

import os

from celery import Celery

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")

app = Celery("construction_crm")
app.config_from_object("django.conf:settings", namespace="CELERY")
app.autodiscover_tasks()


@app.task(bind=True, ignore_result=True)
def debug_task(self) -> str:  # pragma: no cover - smoke helper
    return f"request: {self.request!r}"
