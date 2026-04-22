import json
from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from openai import AsyncOpenAI
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["qa"])
openai_client = AsyncOpenAI()


class QARequest(BaseModel):
    customer_id: str = Field(..., min_length=1, max_length=100)
    question: str = Field(..., min_length=1, max_length=2000)
    session_id: str = Field(..., min_length=1, max_length=200)


@router.post("/qa")
async def qa_stream(payload: QARequest, _: dict = Depends(get_current_user)):
    db = get_supabase()

    customer_result = db.table("customers").select("*").eq("id", payload.customer_id).execute()
    customer_data = customer_result.data[0] if customer_result.data else {}

    memory_result = db.table("customer_memory").select("*").eq("customer_id", payload.customer_id).execute()
    memory_summary = memory_result.data[0].get("summary", "") if memory_result.data else ""

    kb_result = db.table("knowledge_base").select("*").execute()
    kb_text = "\n".join(
        f"Q: {e.get('question', '')}\nA: {e.get('answer', '')}"
        for e in (kb_result.data or [])
    )

    session_result = db.table("qa_sessions").select("*").eq("session_id", payload.session_id).execute()
    if session_result.data:
        messages = session_result.data[0].get("messages", [])
    else:
        messages = []
        db.table("qa_sessions").insert({
            "session_id": payload.session_id,
            "customer_id": payload.customer_id,
            "messages": [],
        }).execute()

    system_prompt = (
        "You are a helpful customer support agent. Use the customer's history and knowledge base "
        "to answer their question accurately and empathetically. Be concise. If you don't know, say so honestly.\n\n"
        f"Customer: {customer_data.get('name', 'Customer')} (Plan: {customer_data.get('plan', 'free')})\n\n"
        f"Customer History:\n{memory_summary or 'No previous history'}\n\n"
        f"Knowledge Base:\n{kb_text or 'No KB entries available'}"
    )

    messages_with_new = messages + [{"role": "user", "content": payload.question}]
    openai_messages = [{"role": "system", "content": system_prompt}] + messages_with_new

    async def event_stream():
        full_response = ""
        stream = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=openai_messages,
            stream=True,
        )
        async for chunk in stream:
            delta = chunk.choices[0].delta.content
            if delta:
                full_response += delta
                yield f"data: {json.dumps({'content': delta})}\n\n"

        db.table("qa_sessions").update({
            "messages": messages_with_new + [{"role": "assistant", "content": full_response}]
        }).eq("session_id", payload.session_id).execute()

        yield f"data: {json.dumps({'status': 'done'})}\n\n"

    return StreamingResponse(
        event_stream(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/qa/sessions")
async def get_sessions(_: dict = Depends(get_current_user)):
    db = get_supabase()
    return db.table("qa_sessions").select("*, customers(name, email)").order("updated_at", desc=True).execute().data


@router.get("/qa/sessions/{session_id}")
async def get_session(session_id: str, _: dict = Depends(get_current_user)):
    db = get_supabase()
    result = db.table("qa_sessions").select("*, customers(name, email, plan)").eq("session_id", session_id).execute()
    return result.data[0] if result.data else {}
