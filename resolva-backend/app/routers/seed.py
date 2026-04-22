import uuid
from datetime import datetime, timedelta
import random
from fastapi import APIRouter, Depends
from app.database.supabase_client import get_supabase
from app.middleware.auth import get_current_user

router = APIRouter(tags=["seed"])

CUSTOMERS = [
    {"name": "Alice Chen", "email": "alice@techcorp.io", "company": "TechCorp", "plan": "enterprise"},
    {"name": "Marcus Williams", "email": "marcus@startupxyz.com", "company": "StartupXYZ", "plan": "pro"},
    {"name": "Priya Sharma", "email": "priya@devstudio.co", "company": "DevStudio", "plan": "pro"},
    {"name": "James O'Brien", "email": "james@freelance.dev", "company": None, "plan": "free"},
    {"name": "Sofia Rodriguez", "email": "sofia@mediahouse.com", "company": "MediaHouse", "plan": "enterprise"},
]

KB_ENTRIES = [
    {"category": "account", "question": "How do I reset my password?", "answer": "Click 'Forgot Password' on the login page and enter your email. You'll receive a reset link within 2 minutes. If not, check your spam folder or contact support."},
    {"category": "billing", "question": "How do I upgrade my plan?", "answer": "Go to Settings > Billing and click 'Upgrade Plan'. Choose your desired plan and enter payment details. Upgrades take effect immediately with prorated billing."},
    {"category": "billing", "question": "What is your refund policy?", "answer": "We offer a 30-day money-back guarantee for all paid plans. Contact support within 30 days of payment for a full refund. No questions asked."},
    {"category": "billing", "question": "How do I update my payment method?", "answer": "Navigate to Settings > Billing > Payment Methods. Click 'Add Payment Method' to add a new card. You can set it as default and remove old cards."},
    {"category": "technical", "question": "What are the API rate limits?", "answer": "Free plans: 100 requests/hour. Pro plans: 1,000 requests/hour. Enterprise plans: 10,000 requests/hour. Rate limit headers are included in every response."},
    {"category": "technical", "question": "How do I configure webhooks?", "answer": "Go to Settings > Integrations > Webhooks. Add your endpoint URL and select events to subscribe to. We send a test event to verify the connection. Retries happen 3 times on failure."},
    {"category": "technical", "question": "How do I set up SSO?", "answer": "SSO is available on Enterprise plans. Go to Settings > Security > SSO and follow the SAML 2.0 setup guide. We support Okta, Azure AD, Google Workspace, and any SAML 2.0 provider."},
    {"category": "account", "question": "How do I export my data?", "answer": "Go to Settings > Data > Export. Choose your date range and data types. You'll receive a download link via email within 15 minutes for large exports."},
    {"category": "account", "question": "How do I delete my account?", "answer": "Go to Settings > Account > Danger Zone > Delete Account. This is irreversible. Your data will be permanently deleted after 30 days. Export your data first."},
    {"category": "feature_request", "question": "Can you add dark mode?", "answer": "Dark mode is available. Go to Settings > Appearance and toggle Dark Mode. Your preference is saved per-device. We also support system preference detection."},
    {"category": "billing", "question": "Do you offer discounts for nonprofits?", "answer": "Yes. We offer 50% discounts for verified nonprofits and educational institutions. Email nonprofit@resolva.com with your 501(c)(3) documentation or .edu email."},
    {"category": "technical", "question": "How do I use the API?", "answer": "Get your API key from Settings > API Keys. Include it as a Bearer token in the Authorization header. Full documentation is at docs.resolva.com. Client libraries available for Python, JavaScript, Ruby, and Go."},
    {"category": "account", "question": "How do I add team members?", "answer": "Go to Settings > Team > Invite Members. Enter their email addresses and assign roles (Admin, Editor, or Viewer). They'll receive an invitation email. Team seats vary by plan."},
    {"category": "technical", "question": "Why is my integration not working?", "answer": "First, verify your API key is active in Settings > API Keys. Check that your endpoint URLs use HTTPS. Review the error response body for specific codes. Enable debug logging by adding X-Debug: true to requests."},
    {"category": "billing", "question": "How does billing work for annual plans?", "answer": "Annual plans are billed upfront and offer 20% savings versus monthly billing. You'll receive a receipt immediately. Renewal reminders are sent 30 days before expiry. Cancellation refunds remaining months prorated."},
]

TICKET_TEMPLATES = [
    {"subject": "Cannot log into my account", "body": "I've been trying to log in for the past hour but keep getting 'Invalid credentials'. I'm sure I'm using the right password. This is urgent as I have a deadline today.", "category": "account", "priority": "high", "priority_score": 75},
    {"subject": "Charged twice this month", "body": "I noticed two charges of $49 on my credit card statement for this month. I only have one subscription. Please refund the duplicate charge immediately.", "category": "billing", "priority": "high", "priority_score": 80},
    {"subject": "API rate limit too low for our use case", "body": "We're on the Pro plan but hitting the rate limit every day. Our application makes about 1500 requests per hour. Can we get a custom limit or should we upgrade?", "category": "technical", "priority": "medium", "priority_score": 60},
    {"subject": "Need help with webhook configuration", "body": "I've set up a webhook endpoint but I'm not receiving any events. My endpoint returns 200 but nothing arrives. I've double checked the URL. Any ideas?", "category": "technical", "priority": "medium", "priority_score": 55},
    {"subject": "Request to add Zapier integration", "body": "Would love to see a native Zapier integration. We currently use Zapier for all our automations and having to use the API for your service is creating friction for our team.", "category": "feature_request", "priority": "low", "priority_score": 30},
    {"subject": "How do I export all my data?", "body": "We're doing an internal audit and need to export all our data from the platform. What format is the export in? Can we schedule automated exports?", "category": "account", "priority": "low", "priority_score": 25},
    {"subject": "SSO setup failing with Okta", "body": "Trying to set up SAML SSO with Okta but getting 'SAML response validation failed' error. I've followed the documentation exactly. Our Okta app ID is okta_12345.", "category": "technical", "priority": "critical", "priority_score": 90},
    {"subject": "Refund request for unused subscription", "body": "I accidentally upgraded to Enterprise last week when I meant to upgrade to Pro. I haven't used any enterprise features. Can I get a refund for the difference?", "category": "billing", "priority": "medium", "priority_score": 65},
    {"subject": "Team member invitation emails not sending", "body": "I've tried to invite 3 team members but none of them received the email. I've checked their spam folders. Our team member slots show 0/5 used.", "category": "account", "priority": "high", "priority_score": 70},
    {"subject": "Data export missing some records", "body": "I exported my data last week but comparing to the dashboard counts, I'm missing about 200 records from Q3. The export shows 1847 but dashboard shows 2050.", "category": "technical", "priority": "high", "priority_score": 78},
    {"subject": "Can you add a mobile app?", "body": "I travel a lot and would love to have a mobile app for iOS and Android. The mobile browser experience is okay but a native app with push notifications would be much better.", "category": "feature_request", "priority": "low", "priority_score": 20},
    {"subject": "Subscription cancelled but still being charged", "body": "I cancelled my subscription on the 15th but was still charged on the 1st. I have the cancellation confirmation email. Please refund this charge.", "category": "billing", "priority": "critical", "priority_score": 95},
    {"subject": "Password reset email not arriving", "body": "I've requested a password reset 3 times in the last 30 minutes and nothing is arriving. I've checked spam. Is there an issue with your email system?", "category": "account", "priority": "high", "priority_score": 72},
    {"subject": "API returning 500 errors intermittently", "body": "Since this morning, about 1 in 10 API calls returns a 500 error with no body. My code hasn't changed. Is there a known issue on your end?", "category": "technical", "priority": "critical", "priority_score": 92},
    {"subject": "Want to add bulk import feature", "body": "We have thousands of records to import and doing it one by one through the UI is not feasible. A CSV import feature would save us hours. Is this on the roadmap?", "category": "feature_request", "priority": "low", "priority_score": 35},
    {"subject": "Account locked after too many attempts", "body": "My account got locked after some failed login attempts. How long does the lockout last? Can you unlock it manually?", "category": "account", "priority": "medium", "priority_score": 50},
    {"subject": "Upgrade to annual plan - need invoice", "body": "I'd like to upgrade from monthly Pro to annual Enterprise. Can you send me an invoice I can share with our procurement team for approval before I proceed?", "category": "billing", "priority": "low", "priority_score": 40},
    {"subject": "Webhook delivery failing with SSL error", "body": "Our webhooks stopped delivering 2 days ago. The error log shows SSL certificate verification failed. Our cert was just renewed, it's valid. Using Let's Encrypt.", "category": "technical", "priority": "high", "priority_score": 82},
    {"subject": "Request: dark mode toggle in mobile browser", "body": "The desktop app respects system dark mode settings but the mobile browser version doesn't. Could you add a manual toggle in the header for mobile users?", "category": "feature_request", "priority": "low", "priority_score": 28},
    {"subject": "Need to change billing email address", "body": "Our finance team has a new email address and all invoices should go there instead. Current billing email is finance@oldcompany.com, new one is ap@company.com.", "category": "billing", "priority": "low", "priority_score": 30},
]


@router.get("/seed")
async def seed_data(_: dict = Depends(get_current_user)):
    db = get_supabase()

    db.table("interactions").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    db.table("qa_sessions").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    db.table("customer_memory").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    db.table("tickets").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    db.table("knowledge_base").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()
    db.table("customers").delete().neq("id", "00000000-0000-0000-0000-000000000000").execute()

    customers_result = db.table("customers").insert(CUSTOMERS).execute()
    customer_ids = [c["id"] for c in customers_result.data]

    db.table("knowledge_base").insert(KB_ENTRIES).execute()

    statuses = ["open", "in_progress", "resolved", "resolved", "resolved", "escalated", "open"]
    now = datetime.utcnow()
    tickets_to_insert = []
    for i, tmpl in enumerate(TICKET_TEMPLATES):
        cust_id = customer_ids[i % len(customer_ids)]
        status = statuses[i % len(statuses)]
        days_ago = random.randint(0, 29)
        created = (now - timedelta(days=days_ago)).isoformat()
        updated = (now - timedelta(days=max(0, days_ago - 1))).isoformat()
        ticket = {
            "customer_id": cust_id,
            "subject": tmpl["subject"],
            "body": tmpl["body"],
            "category": tmpl["category"],
            "priority": tmpl["priority"],
            "priority_score": tmpl["priority_score"],
            "status": status,
            "source": random.choice(["dashboard", "email"]),
            "created_at": created,
            "updated_at": updated,
        }
        if status == "resolved":
            ticket["resolution"] = f"Thank you for reaching out. We have investigated and resolved your issue regarding: {tmpl['subject']}. Please let us know if you need any further assistance."
        elif status == "escalated":
            ticket["escalation_reason"] = "Complex issue requiring human review and specialised expertise."
            ticket["assigned_to"] = random.choice(["billing_team", "tech_team", "account_team", "senior_support"])
        tickets_to_insert.append(ticket)

    tickets_result = db.table("tickets").insert(tickets_to_insert).execute()
    ticket_ids = [t["id"] for t in tickets_result.data]

    memories = [
        {"customer_id": customer_ids[0], "summary": "Enterprise customer with high technical expertise. Has raised API rate limit concerns twice. Generally resolves issues quickly once given documentation. No billing issues. Very responsive."},
        {"customer_id": customer_ids[1], "summary": "Pro plan customer who frequently requests new features. Has had one billing dispute that was resolved. Technically proficient. Uses webhooks extensively."},
        {"customer_id": customer_ids[2], "summary": "Pro plan developer. Mostly technical issues around integrations. Has successfully set up SSO. Occasionally confused about API documentation."},
        {"customer_id": customer_ids[3], "summary": "Free tier user. Limited technical background. Has had password reset issues twice. May benefit from upgrading to paid plan for better support."},
        {"customer_id": customer_ids[4], "summary": "Enterprise customer with large team. Multiple billing inquiries — likely in procurement-driven environment. Needs invoices for approval processes. High value account."},
    ]
    db.table("customer_memory").insert(memories).execute()

    interactions = []
    for i, tid in enumerate(ticket_ids[:5]):
        cust_id = customer_ids[i % len(customer_ids)]
        interactions.append({"ticket_id": tid, "customer_id": cust_id, "role": "customer", "content": TICKET_TEMPLATES[i]["body"]})
        if TICKET_TEMPLATES[i]["priority"] in ["high", "critical"]:
            interactions.append({"ticket_id": tid, "customer_id": cust_id, "role": "agent", "content": "Thank you for reaching out. We are looking into this urgently and will respond within 2 hours."})
    db.table("interactions").insert(interactions).execute()

    sessions = [
        {
            "session_id": str(uuid.uuid4()),
            "customer_id": customer_ids[0],
            "messages": [
                {"role": "user", "content": "Hi, I need help understanding my invoice"},
                {"role": "assistant", "content": "I would be happy to help you understand your invoice. Could you tell me which specific charges you have questions about?"},
                {"role": "user", "content": "There's a $299 charge I don't recognise"},
                {"role": "assistant", "content": "That $299 charge corresponds to your Enterprise plan renewal. Your plan renews on the 1st of each month. If you would like a detailed breakdown, I can send it to your billing email."},
            ],
        },
        {
            "session_id": str(uuid.uuid4()),
            "customer_id": customer_ids[1],
            "messages": [
                {"role": "user", "content": "How do I increase my API rate limit?"},
                {"role": "assistant", "content": "On the Pro plan, you have 1,000 requests/hour. To increase this, you can upgrade to Enterprise for 10,000 requests/hour, or contact us for a custom rate limit if you have specific needs."},
            ],
        },
        {
            "session_id": str(uuid.uuid4()),
            "customer_id": customer_ids[2],
            "messages": [
                {"role": "user", "content": "My webhooks stopped working"},
                {"role": "assistant", "content": "Let us troubleshoot this. Can you tell me: 1) When did they stop working? 2) What error are you seeing in the webhook logs? 3) Is your endpoint returning a 200 status code?"},
            ],
        },
    ]
    db.table("qa_sessions").insert(sessions).execute()

    return {"status": "seeded", "customers": len(customer_ids), "tickets": len(ticket_ids), "kb_entries": len(KB_ENTRIES), "qa_sessions": 3}
