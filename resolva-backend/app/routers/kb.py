from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["knowledge_base"])

VALID_CATEGORIES = {"billing", "technical", "account", "feature_request", "other"}


class KBEntry(BaseModel):
    category: str = Field(..., pattern="^(billing|technical|account|feature_request|other)$")
    question: str = Field(..., min_length=1, max_length=1000)
    answer: str = Field(..., min_length=1, max_length=10000)


class KBUpdate(BaseModel):
    category: Optional[str] = Field(None, pattern="^(billing|technical|account|feature_request|other)$")
    question: Optional[str] = Field(None, max_length=1000)
    answer: Optional[str] = Field(None, max_length=10000)


@router.get("/kb")
async def get_kb(_: dict = Depends(get_current_user)):
    db = get_supabase()
    return db.table("knowledge_base").select("*").order("created_at", desc=True).execute().data


@router.post("/kb")
async def add_kb_entry(payload: KBEntry, _: dict = Depends(get_current_user)):
    db = get_supabase()
    result = db.table("knowledge_base").insert(payload.dict()).execute()
    return result.data[0] if result.data else {}


@router.patch("/kb/{kb_id}")
async def update_kb_entry(kb_id: str, payload: KBUpdate, _: dict = Depends(get_current_user)):
    db = get_supabase()
    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    result = db.table("knowledge_base").update(update_data).eq("id", kb_id).execute()
    return result.data[0] if result.data else {}


@router.delete("/kb/{kb_id}")
async def delete_kb_entry(kb_id: str, _: dict = Depends(get_current_user)):
    db = get_supabase()
    db.table("knowledge_base").delete().eq("id", kb_id).execute()
    return {"deleted": kb_id}
