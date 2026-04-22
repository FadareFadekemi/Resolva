import secrets
from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["settings"])


class SettingsUpdate(BaseModel):
    from_email: Optional[str] = Field(None, max_length=320)
    from_name: Optional[str] = Field(None, max_length=200)
    escalation_email: Optional[str] = Field(None, max_length=320)
    dashboard_url: Optional[str] = Field(None, max_length=500)


@router.get("/settings")
async def get_settings(_: dict = Depends(get_current_user)):
    db = get_supabase()
    result = db.table("settings").select("*").limit(1).execute()
    if result.data:
        return result.data[0]
    return {"from_email": "", "from_name": "Resolva Support", "escalation_email": "", "dashboard_url": "", "widget_key": ""}


@router.patch("/settings")
async def update_settings(payload: SettingsUpdate, _: dict = Depends(get_current_user)):
    db = get_supabase()
    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    existing = db.table("settings").select("id").limit(1).execute()
    if existing.data:
        result = db.table("settings").update(update_data).eq("id", existing.data[0]["id"]).execute()
    else:
        result = db.table("settings").insert(update_data).execute()
    return result.data[0] if result.data else {}


@router.post("/settings/generate-widget-key")
async def generate_widget_key(_: dict = Depends(get_current_user)):
    db = get_supabase()
    new_key = f"wk_{secrets.token_urlsafe(32)}"
    existing = db.table("settings").select("id").limit(1).execute()
    if existing.data:
        db.table("settings").update({"widget_key": new_key}).eq("id", existing.data[0]["id"]).execute()
    else:
        db.table("settings").insert({"widget_key": new_key}).execute()
    return {"widget_key": new_key}
