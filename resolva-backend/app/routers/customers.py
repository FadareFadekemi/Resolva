from typing import Optional
from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["customers"])


class CustomerCreate(BaseModel):
    name: str = Field(..., min_length=1, max_length=200)
    email: EmailStr
    company: Optional[str] = Field(None, max_length=200)
    plan: Optional[str] = Field("free", pattern="^(free|pro|enterprise)$")


class CustomerUpdate(BaseModel):
    name: Optional[str] = Field(None, max_length=200)
    email: Optional[EmailStr] = None
    company: Optional[str] = Field(None, max_length=200)
    plan: Optional[str] = Field(None, pattern="^(free|pro|enterprise)$")


@router.get("/customers")
async def get_customers(_: dict = Depends(get_current_user)):
    db = get_supabase()
    return db.table("customers").select("*").order("created_at", desc=True).execute().data


@router.get("/customers/{customer_id}")
async def get_customer(customer_id: str, _: dict = Depends(get_current_user)):
    db = get_supabase()
    customer = db.table("customers").select("*").eq("id", customer_id).execute()
    memory = db.table("customer_memory").select("*").eq("customer_id", customer_id).execute()
    tickets = db.table("tickets").select("*").eq("customer_id", customer_id).order("created_at", desc=True).execute()
    return {
        "customer": customer.data[0] if customer.data else None,
        "memory": memory.data[0] if memory.data else None,
        "tickets": tickets.data,
    }


@router.post("/customers")
async def create_customer(payload: CustomerCreate, _: dict = Depends(get_current_user)):
    db = get_supabase()
    result = db.table("customers").insert(payload.dict()).execute()
    return result.data[0] if result.data else {}


@router.patch("/customers/{customer_id}")
async def update_customer(customer_id: str, payload: CustomerUpdate, _: dict = Depends(get_current_user)):
    db = get_supabase()
    update_data = {k: v for k, v in payload.dict().items() if v is not None}
    result = db.table("customers").update(update_data).eq("id", customer_id).execute()
    return result.data[0] if result.data else {}
