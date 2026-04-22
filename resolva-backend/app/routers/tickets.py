import json
from typing import Optional
from fastapi import APIRouter, Query, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from app.database.supabase_client import get_supabase
from app.agents.pipeline import graph, AgentState
from app.middleware.auth import get_current_user

router = APIRouter(tags=["tickets"])


class TicketSubmit(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=100)
    subject: str = Field(..., min_length=1, max_length=500)
    body: str = Field(..., min_length=1, max_length=10000)


class StatusUpdate(BaseModel):
    status: str = Field(..., pattern="^(open|in_progress|resolved|escalated)$")


def _serialize(obj):
    if isinstance(obj, dict):
        return {k: _serialize(v) for k, v in obj.items()}
    if isinstance(obj, list):
        if len(obj) > 5:
            return f"[{len(obj)} items]"
        return [_serialize(i) for i in obj]
    return obj


@router.post("/tickets/submit")
async def submit_ticket(payload: TicketSubmit, _: dict = Depends(get_current_user)):
    db = get_supabase()

    customer_result = db.table("customers").select("*").eq("id", payload.customer_id).execute()
    if not customer_result.data:
        from fastapi import HTTPException
        raise HTTPException(status_code=404, detail="Customer not found")
    customer_data = customer_result.data[0]

    ticket_result = db.table("tickets").insert({
        "customer_id": payload.customer_id,
        "subject": payload.subject,
        "body": payload.body,
        "status": "open",
        "source": "dashboard",
    }).execute()
    ticket_id = ticket_result.data[0]["id"]

    db.table("interactions").insert({
        "ticket_id": ticket_id,
        "customer_id": payload.customer_id,
        "role": "customer",
        "content": f"Subject: {payload.subject}\n\n{payload.body}",
    }).execute()

    initial_state: AgentState = {
        "ticket_id": ticket_id,
        "customer_id": payload.customer_id,
        "customer_name": customer_data.get("name", "Customer"),
        "customer_plan": customer_data.get("plan", "free"),
        "subject": payload.subject,
        "body": payload.body,
        "category": "",
        "priority": "",
        "priority_score": 0,
        "customer_memory": "",
        "past_tickets": [],
        "kb_results": [],
        "resolution": "",
        "escalation_required": False,
        "escalation_reason": "",
        "assigned_to": "",
        "final_response": "",
    }

    async def event_stream():
        async for event in graph.astream(initial_state, stream_mode="updates"):
            for node_name, node_data in event.items():
                safe_data = _serialize(node_data or {})
                yield f"data: {json.dumps({'agent': node_name, 'status': 'complete', 'result': safe_data})}\n\n"

        final_ticket = db.table("tickets").select("*, customers(name, email, company, plan)").eq("id", ticket_id).execute()
        ticket_data = final_ticket.data[0] if final_ticket.data else {}
        yield f"data: {json.dumps({'status': 'done', 'ticket': ticket_data})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/tickets")
async def get_tickets(
    status: Optional[str] = Query(None),
    priority: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    _: dict = Depends(get_current_user),
):
    db = get_supabase()
    query = db.table("tickets").select("*, customers(name, email, company, plan)").order("created_at", desc=True)
    if status:
        query = query.eq("status", status)
    if priority:
        query = query.eq("priority", priority)
    if category:
        query = query.eq("category", category)
    return query.execute().data


@router.get("/tickets/{ticket_id}")
async def get_ticket(ticket_id: str, _: dict = Depends(get_current_user)):
    db = get_supabase()
    ticket = db.table("tickets").select("*, customers(name, email, company, plan)").eq("id", ticket_id).execute()
    interactions = db.table("interactions").select("*").eq("ticket_id", ticket_id).order("created_at").execute()
    return {
        "ticket": ticket.data[0] if ticket.data else None,
        "interactions": interactions.data,
    }


@router.patch("/tickets/{ticket_id}/status")
async def update_ticket_status(ticket_id: str, payload: StatusUpdate, _: dict = Depends(get_current_user)):
    db = get_supabase()
    result = db.table("tickets").update({"status": payload.status}).eq("id", ticket_id).execute()
    return result.data[0] if result.data else {}


@router.delete("/tickets/{ticket_id}")
async def delete_ticket(ticket_id: str, _: dict = Depends(get_current_user)):
    db = get_supabase()
    db.table("interactions").delete().eq("ticket_id", ticket_id).execute()
    db.table("tickets").delete().eq("id", ticket_id).execute()
    return {"deleted": ticket_id}
