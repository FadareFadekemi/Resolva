from datetime import datetime, timedelta
from collections import Counter
from fastapi import APIRouter, Depends
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["analytics"])


@router.get("/analytics")
async def get_analytics(_: dict = Depends(get_current_user)):
    db = get_supabase()
    tickets = db.table("tickets").select("*").execute().data or []

    total = len(tickets)
    resolved = [t for t in tickets if t["status"] == "resolved"]
    escalated = [t for t in tickets if t["status"] == "escalated"]

    resolution_rate = (len(resolved) / total * 100) if total else 0.0

    times = []
    for t in resolved:
        try:
            created = datetime.fromisoformat(t["created_at"].replace("Z", "+00:00"))
            updated = datetime.fromisoformat(t["updated_at"].replace("Z", "+00:00"))
            times.append((updated - created).total_seconds())
        except Exception:
            pass

    avg_time = sum(times) / len(times) if times else 0.0

    today = datetime.utcnow()
    last_30 = {(today - timedelta(days=i)).strftime("%Y-%m-%d"): 0 for i in range(29, -1, -1)}
    for t in tickets:
        day = (t.get("created_at") or "")[:10]
        if day in last_30:
            last_30[day] += 1

    escalation_reasons = [t.get("escalation_reason", "") for t in escalated if t.get("escalation_reason")]

    return {
        "total_tickets": total,
        "resolved_by_ai": len(resolved),
        "escalated": len(escalated),
        "resolution_rate": round(resolution_rate, 1),
        "avg_resolution_time_seconds": round(avg_time, 1),
        "tickets_by_category": dict(Counter(t.get("category") for t in tickets if t.get("category"))),
        "tickets_by_priority": dict(Counter(t.get("priority") for t in tickets if t.get("priority"))),
        "tickets_by_status": dict(Counter(t.get("status") for t in tickets)),
        "tickets_last_30_days": [{"date": k, "count": v} for k, v in sorted(last_30.items())],
        "top_escalation_reasons": [{"reason": r, "count": c} for r, c in Counter(escalation_reasons).most_common(5)],
    }
