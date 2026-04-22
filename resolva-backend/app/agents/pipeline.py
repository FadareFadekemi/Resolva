import os
import json
from typing import TypedDict, List, Any, Optional
from langgraph.graph import StateGraph, END
from langchain_openai import ChatOpenAI
from tavily import TavilyClient
from app.database.supabase_client import get_supabase


class AgentState(TypedDict):
    ticket_id: str
    customer_id: str
    customer_name: str
    customer_plan: str
    subject: str
    body: str
    category: str
    priority: str
    priority_score: int
    customer_memory: str
    past_tickets: list
    kb_results: list
    resolution: str
    escalation_required: bool
    escalation_reason: str
    assigned_to: str
    final_response: str


def get_llm():
    return ChatOpenAI(model="gpt-4o", temperature=0)


def classifier_node(state: AgentState) -> dict:
    llm = get_llm()
    prompt = (
        "You are a support ticket classifier. Given a ticket subject and body, "
        "return only valid JSON with no markdown, no backticks:\n"
        '{ "category": "billing"|"technical"|"account"|"feature_request"|"other", '
        '"priority": "low"|"medium"|"high"|"critical", '
        '"priority_score": 0-100, "reasoning": "string" }\n\n'
        f"Subject: {state['subject']}\nBody: {state['body']}"
    )
    response = llm.invoke(prompt)
    try:
        data = json.loads(response.content)
    except json.JSONDecodeError:
        data = {"category": "other", "priority": "medium", "priority_score": 50}

    return {
        "category": data.get("category", "other"),
        "priority": data.get("priority", "medium"),
        "priority_score": data.get("priority_score", 50),
    }


def memory_node(state: AgentState) -> dict:
    db = get_supabase()
    customer_id = state["customer_id"]

    memory_result = (
        db.table("customer_memory")
        .select("*")
        .eq("customer_id", customer_id)
        .execute()
    )
    customer_memory = ""
    if memory_result.data:
        customer_memory = memory_result.data[0].get("summary", "")

    tickets_result = (
        db.table("tickets")
        .select("id, subject, status, resolution, category, priority, created_at")
        .eq("customer_id", customer_id)
        .order("created_at", desc=True)
        .limit(5)
        .execute()
    )
    past_tickets = tickets_result.data if tickets_result.data else []

    return {
        "customer_memory": customer_memory,
        "past_tickets": past_tickets,
    }


def kb_search_node(state: AgentState) -> dict:
    db = get_supabase()
    category = state["category"]
    subject = state["subject"]
    body = state["body"]

    kb_result = (
        db.table("knowledge_base").select("*").eq("category", category).execute()
    )
    kb_results = kb_result.data if kb_result.data else []

    if not kb_results:
        tavily_key = os.getenv("TAVILY_API_KEY")
        if tavily_key:
            try:
                tavily = TavilyClient(api_key=tavily_key)
                search_result = tavily.search(
                    query=f"customer support: {subject} {body[:200]}",
                    search_depth="advanced",
                    max_results=3,
                )
                kb_results = [
                    {
                        "question": r.get("title", ""),
                        "answer": r.get("content", ""),
                        "source": r.get("url", ""),
                    }
                    for r in search_result.get("results", [])
                ]
            except Exception:
                kb_results = []

    return {"kb_results": kb_results}


def resolution_node(state: AgentState) -> dict:
    llm = get_llm()
    kb_text = "\n".join(
        [
            f"Q: {r.get('question', '')}\nA: {r.get('answer', '')}"
            for r in state.get("kb_results", [])
        ]
    )
    past_text = "\n".join(
        [
            f"- [{t.get('status')}] {t.get('subject', '')}: {t.get('resolution', 'No resolution')}"
            for t in state.get("past_tickets", [])
        ]
    )

    prompt = (
        "You are an expert customer support agent for a SaaS company. Using the customer's history, "
        "past tickets, and knowledge base results provided, write a helpful, empathetic resolution. "
        "If you cannot resolve confidently, set escalation_required to true. "
        "Return only valid JSON with no markdown, no backticks:\n"
        '{ "resolution": "string", "escalation_required": bool, '
        '"escalation_reason": "string", '
        '"assigned_to": "billing_team"|"tech_team"|"account_team"|"senior_support" }\n\n'
        f"Customer: {state['customer_name']} (Plan: {state['customer_plan']})\n"
        f"Subject: {state['subject']}\nBody: {state['body']}\n\n"
        f"Customer History:\n{state.get('customer_memory', 'No history available')}\n\n"
        f"Past Tickets:\n{past_text or 'No past tickets'}\n\n"
        f"Knowledge Base:\n{kb_text or 'No KB entries found'}"
    )

    response = llm.invoke(prompt)
    try:
        data = json.loads(response.content)
    except json.JSONDecodeError:
        data = {
            "resolution": response.content,
            "escalation_required": True,
            "escalation_reason": "Could not parse AI response",
            "assigned_to": "senior_support",
        }

    return {
        "resolution": data.get("resolution", ""),
        "escalation_required": data.get("escalation_required", False),
        "escalation_reason": data.get("escalation_reason", ""),
        "assigned_to": data.get("assigned_to", "senior_support"),
    }


def memory_update_node(state: AgentState) -> dict:
    llm = get_llm()
    db = get_supabase()
    customer_id = state["customer_id"]

    prompt = (
        "Update this customer's support history summary with the new interaction. "
        "Keep it under 200 words. Focus on patterns, recurring issues, and resolution outcomes. "
        "Return plain text only.\n\n"
        f"Existing Summary:\n{state.get('customer_memory', 'No previous history')}\n\n"
        f"New Interaction:\n"
        f"Subject: {state['subject']}\n"
        f"Category: {state['category']}\n"
        f"Priority: {state['priority']}\n"
        f"Resolution: {state.get('resolution', 'Escalated')}\n"
        f"Escalated: {state.get('escalation_required', False)}"
    )

    response = llm.invoke(prompt)
    new_summary = response.content.strip()

    existing = (
        db.table("customer_memory")
        .select("id")
        .eq("customer_id", customer_id)
        .execute()
    )
    if existing.data:
        db.table("customer_memory").update(
            {"summary": new_summary}
        ).eq("customer_id", customer_id).execute()
    else:
        db.table("customer_memory").insert(
            {"customer_id": customer_id, "summary": new_summary}
        ).execute()

    return {}


def tracker_node(state: AgentState) -> dict:
    db = get_supabase()
    ticket_id = state["ticket_id"]

    if state.get("escalation_required"):
        update_data = {
            "status": "escalated",
            "escalation_reason": state.get("escalation_reason", ""),
            "assigned_to": state.get("assigned_to", "senior_support"),
            "resolution": state.get("resolution", ""),
            "category": state.get("category", "other"),
            "priority": state.get("priority", "medium"),
            "priority_score": state.get("priority_score", 50),
        }
    else:
        update_data = {
            "status": "resolved",
            "resolution": state.get("resolution", ""),
            "category": state.get("category", "other"),
            "priority": state.get("priority", "medium"),
            "priority_score": state.get("priority_score", 50),
        }

    db.table("tickets").update(update_data).eq("id", ticket_id).execute()

    db.table("interactions").insert(
        {
            "ticket_id": ticket_id,
            "customer_id": state["customer_id"],
            "role": "agent",
            "content": state.get("resolution", state.get("escalation_reason", "")),
        }
    ).execute()

    return {}


def build_graph():
    workflow = StateGraph(AgentState)

    workflow.add_node("classifier", classifier_node)
    workflow.add_node("memory", memory_node)
    workflow.add_node("kb_search", kb_search_node)
    workflow.add_node("resolution", resolution_node)
    workflow.add_node("memory_update", memory_update_node)
    workflow.add_node("tracker", tracker_node)

    workflow.set_entry_point("classifier")
    workflow.add_edge("classifier", "memory")
    workflow.add_edge("memory", "kb_search")
    workflow.add_edge("kb_search", "resolution")
    workflow.add_edge("resolution", "memory_update")
    workflow.add_edge("memory_update", "tracker")
    workflow.add_edge("tracker", END)

    return workflow.compile()


graph = build_graph()
