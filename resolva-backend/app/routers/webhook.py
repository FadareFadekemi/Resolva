import os
import re
from fastapi import APIRouter, Request, BackgroundTasks, HTTPException
from app.database.supabase_client import get_supabase
from app.agents.pipeline import graph, AgentState
from app.services.email_service import (
    send_resolution_email,
    send_escalation_email,
    send_acknowledgement_email,
)

router = APIRouter(tags=["webhook"])

WEBHOOK_SECRET = os.getenv("WEBHOOK_SECRET", "")


def parse_sender(from_field: str) -> tuple:
    match = re.match(r'"?(.+?)"?\s*<(.+?)>', from_field.strip())
    if match:
        name = match.group(1).strip().strip('"')
        email = match.group(2).strip()
        return name, email
    email = from_field.strip()
    name = email.split("@")[0].replace(".", " ").title()
    return name, email


def parse_email_body(text: str, html: str) -> str:
    if text:
        body = text
    elif html:
        try:
            from bs4 import BeautifulSoup
            body = BeautifulSoup(html, "html.parser").get_text(separator="\n")
        except Exception:
            body = html
    else:
        return ""

    body = re.split(r"On .+wrote:", body, flags=re.DOTALL)[0]
    body = body.split("-----Original Message-----")[0]
    lines = [line for line in body.split("\n") if not line.strip().startswith(">")]
    return "\n".join(lines).strip()


async def process_inbound_email(form_data: dict):
    db = get_supabase()

    from_field = form_data.get("from", "")
    sender_name, sender_email = parse_sender(from_field)
    subject = form_data.get("subject", "Support Request")
    body = parse_email_body(form_data.get("text", ""), form_data.get("html", ""))

    if not body:
        return

    # HUMAN override check
    if body.strip().upper() == "HUMAN":
        customer_result = (
            db.table("customers").select("id").eq("email", sender_email).execute()
        )
        if customer_result.data:
            cust_id = customer_result.data[0]["id"]
            recent = (
                db.table("tickets")
                .select("id")
                .eq("customer_id", cust_id)
                .eq("status", "resolved")
                .order("created_at", desc=True)
                .limit(1)
                .execute()
            )
            if recent.data:
                db.table("tickets").update(
                    {
                        "status": "escalated",
                        "escalation_reason": "Customer requested human agent",
                    }
                ).eq("id", recent.data[0]["id"]).execute()
        send_acknowledgement_email(sender_email, sender_name)
        return

    # Customer lookup or creation
    existing = (
        db.table("customers").select("*").eq("email", sender_email).execute()
    )
    if existing.data:
        customer = existing.data[0]
    else:
        new_cust = db.table("customers").insert(
            {"name": sender_name, "email": sender_email, "plan": "free"}
        ).execute()
        customer = new_cust.data[0]

    customer_id = customer["id"]

    ticket_result = db.table("tickets").insert(
        {
            "customer_id": customer_id,
            "subject": subject,
            "body": body,
            "status": "open",
            "source": "email",
        }
    ).execute()
    ticket_id = ticket_result.data[0]["id"]

    db.table("interactions").insert(
        {
            "ticket_id": ticket_id,
            "customer_id": customer_id,
            "role": "customer",
            "content": f"Subject: {subject}\n\n{body}",
        }
    ).execute()

    initial_state: AgentState = {
        "ticket_id": ticket_id,
        "customer_id": customer_id,
        "customer_name": customer.get("name", sender_name),
        "customer_plan": customer.get("plan", "free"),
        "subject": subject,
        "body": body,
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

    final_state = dict(initial_state)
    async for event in graph.astream(initial_state, stream_mode="updates"):
        for node_name, node_data in event.items():
            if node_data:
                final_state.update(node_data)

    if final_state.get("escalation_required"):
        send_escalation_email(
            sender_name=sender_name,
            sender_email=sender_email,
            subject=subject,
            customer_plan=customer.get("plan", "free"),
            past_tickets_count=len(final_state.get("past_tickets", [])),
            category=final_state.get("category", ""),
            priority=final_state.get("priority", "medium"),
            priority_score=final_state.get("priority_score", 0),
            assigned_to=final_state.get("assigned_to", "senior_support"),
            escalation_reason=final_state.get("escalation_reason", ""),
            customer_memory=final_state.get("customer_memory", ""),
            body=body,
            resolution=final_state.get("resolution", ""),
            ticket_id=ticket_id,
        )
    else:
        send_resolution_email(
            to_email=sender_email,
            sender_name=sender_name,
            subject=subject,
            resolution=final_state.get("resolution", ""),
            ticket_id=ticket_id,
        )

    db.table("interactions").insert(
        {
            "ticket_id": ticket_id,
            "customer_id": customer_id,
            "role": "system",
            "content": f"Email processed via webhook. Status: {'escalated' if final_state.get('escalation_required') else 'resolved'}",
        }
    ).execute()


@router.post("/webhook/inbound-email")
async def inbound_email(
    request: Request, token: str, background_tasks: BackgroundTasks
):
    if WEBHOOK_SECRET and token != WEBHOOK_SECRET:
        raise HTTPException(status_code=403, detail="Invalid token")

    form_data = await request.form()
    form_dict = dict(form_data)
    background_tasks.add_task(process_inbound_email, form_dict)
    return {"status": "received"}
