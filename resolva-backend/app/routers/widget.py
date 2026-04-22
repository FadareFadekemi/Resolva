import json
from fastapi import APIRouter, Request, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field, validator
from openai import AsyncOpenAI
from app.database.supabase_client import get_supabase

router = APIRouter(tags=["widget"])
openai_client = AsyncOpenAI()


class WidgetChatRequest(BaseModel):
    widget_key: str = Field(..., min_length=1, max_length=200)
    session_id: str = Field(..., min_length=1, max_length=200)
    question: str = Field(..., min_length=1, max_length=2000)

    @validator("question")
    def strip_question(cls, v):
        v = v.strip()
        if not v:
            raise ValueError("Question cannot be empty")
        return v


@router.post("/widget/chat")
async def widget_chat(request: Request, payload: WidgetChatRequest):
    db = get_supabase()

    settings_result = db.table("settings").select("widget_key, from_name").limit(1).execute()
    if not settings_result.data:
        raise HTTPException(status_code=403, detail="Widget not configured")

    stored_key = settings_result.data[0].get("widget_key", "")
    if not stored_key or stored_key != payload.widget_key:
        raise HTTPException(status_code=403, detail="Invalid widget key")

    from_name = settings_result.data[0].get("from_name") or "Support"

    session_result = db.table("qa_sessions").select("*").eq("session_id", payload.session_id).execute()
    if session_result.data:
        messages = session_result.data[0].get("messages", [])
    else:
        messages = []
        db.table("qa_sessions").insert({"session_id": payload.session_id, "messages": []}).execute()

    kb_result = db.table("knowledge_base").select("*").execute()
    kb_text = "\n".join(
        f"Q: {e.get('question', '')}\nA: {e.get('answer', '')}"
        for e in (kb_result.data or [])
    )

    system_prompt = (
        f"You are a helpful customer support agent for {from_name}. "
        "Answer questions accurately and empathetically using the knowledge base below. "
        "Be concise. If you don't know, say so honestly.\n\n"
        f"Knowledge Base:\n{kb_text or 'No articles available yet.'}"
    )

    messages_with_new = messages + [{"role": "user", "content": payload.question}]
    openai_messages = [{"role": "system", "content": system_prompt}] + messages_with_new

    async def event_stream():
        full_response = ""
        stream = await openai_client.chat.completions.create(
            model="gpt-4o",
            messages=openai_messages,
            stream=True,
            max_tokens=800,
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
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Access-Control-Allow-Origin": "*",
        },
    )


@router.options("/widget/chat")
async def widget_chat_preflight():
    from fastapi.responses import Response
    return Response(
        headers={
            "Access-Control-Allow-Origin": "*",
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
        }
    )
