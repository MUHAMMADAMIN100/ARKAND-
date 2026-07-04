from fastapi import APIRouter

from . import (
    additional,
    admin,
    approvals,
    attachments,
    auth,
    contracts,
    finance,
    kpi,
    leads,
    projects,
    refs,
    reminders,
    reports,
    supervision,
    tasks,
    visits,
)

api_router = APIRouter()
api_router.include_router(auth.router, prefix="/auth", tags=["auth"])
api_router.include_router(admin.router, prefix="/users", tags=["users"])
api_router.include_router(refs.router, prefix="/refs", tags=["refs"])
api_router.include_router(leads.router, prefix="/leads", tags=["leads"])
api_router.include_router(contracts.router, prefix="/contracts", tags=["contracts"])
api_router.include_router(projects.router, prefix="/projects", tags=["projects"])
api_router.include_router(tasks.router, prefix="/tasks", tags=["tasks"])
api_router.include_router(approvals.router, prefix="/approvals", tags=["approvals"])
api_router.include_router(additional.router, prefix="/additional", tags=["additional"])
api_router.include_router(supervision.router, prefix="/supervision", tags=["supervision"])
api_router.include_router(visits.router, prefix="/visits", tags=["visits"])
api_router.include_router(finance.router, prefix="/finance", tags=["finance"])
api_router.include_router(reports.router, prefix="/reports", tags=["reports"])
api_router.include_router(kpi.router, prefix="/kpi", tags=["kpi"])
api_router.include_router(attachments.router, prefix="/attachments", tags=["attachments"])
api_router.include_router(reminders.router, prefix="/reminders", tags=["reminders"])
