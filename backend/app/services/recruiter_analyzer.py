import re
from difflib import SequenceMatcher
from urllib.parse import urlsplit

from app.services.fraud_analyzer import analyze_fraud_message

RISK_THRESHOLDS = ((25, "medium"), (50, "high"), (75, "critical"))
SCORING = {
    "recruiter_identity": (8, "low"),
    "company_information": (6, "low"),
    "email_domain_mismatch": (14, "medium"),
    "company_domain_mismatch": (12, "medium"),
    "payment_request": (22, "high"),
    "suspicious_payment_method": (18, "medium"),
    "sensitive_information": (22, "high"),
    "urgency_pressure": (12, "medium"),
    "suspicious_link": (12, "medium"),
    "informal_channel": (10, "low"),
    "recruitment_claim": (12, "medium"),
    "job_company_inconsistency": (10, "medium"),
}

RISK_SUMMARIES = {
    "low": "Few warning indicators were detected. This check cannot verify a person's identity or the organization's legitimacy.",
    "medium": "Some verification concerns were detected. Confirm recruiter and company details through an independently obtained official channel.",
    "high": "Several suspicious indicators were detected. Independently verify the recruiter and opportunity before sharing information or making payments.",
    "critical": "Multiple serious warning indicators were detected. Do not send money or authentication information until the company independently confirms the request.",
}
VERIFICATION_STEPS = [
    "Visit the official company website manually and check its careers page.",
    "Confirm recruiter identity through contact details obtained independently.",
    "Compare the recruiter email domain with the company website domain.",
    "Do not pay unexpected recruitment fees or share one-time codes.",
    "Never share an OTP, UPI PIN, password, or CVV.",
]

_GENERIC_RECRUITER_RE = re.compile(r"\b(?:dear|hello)\s+candidate\b|\bselected\s+candidate\b|\brecruitment\s+team\b", re.IGNORECASE)
_PERSONAL_EMAIL_DOMAINS = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "icloud.com", "proton.me", "live.com", "aol.com"}
_RECRUITMENT_CLAIM_RE = re.compile(
    r"\b(?:earn\s+[^.!?\n]{0,30}(?:per\s+month|monthly)|no\s+experience|without\s+experience|"
    r"immediate\s+(?:onboarding|joining|hiring)|work\s+from\s+home|remote\s+job|easy\s+money)\b",
    re.IGNORECASE,
)
_SENSITIVE_DETAIL_RE = re.compile(
    r"\b(?:send|share|provide|submit|upload|give|enter|need|require|ask|request|collect)\b[^.!?\n]{0,80}\b(?:personal\s+details|bank\s+details|identity\s+document|passport|aadhaar|aadhar|pan(?:\s+card)?|otp|password|upi\s+pin|cvv|cvc|banking\s+credentials)\b",
    re.IGNORECASE,
)
_DIRECT_MESSAGE_CHANNEL_RE = re.compile(r"\b(?:whatsapp|telegram|signal|text\s+message|sms)\b", re.IGNORECASE)
_URGENCY_CUE_RE = re.compile(
    r"\b(?:today|immediately|immediate\s+(?:onboarding|joining|hiring)|right\s+now|before\s+(?:your\s+)?interview|urgent|asap|without\s+delay)\b",
    re.IGNORECASE,
)


def _redact_value(text: str) -> str:
    return re.sub(r"(?<![A-Za-z])\d{4,}(?![A-Za-z])", "[redacted]", text)


def _indicator(category: str, title: str, explanation: str, evidence: list[str]) -> dict:
    score, severity = SCORING.get(category, (5, "low"))
    return {
        "category": category,
        "title": title,
        "severity": severity,
        "score_contribution": score,
        "explanation": explanation,
        "evidence": list(dict.fromkeys(evidence)),
    }


def _normalized_company_brand(company_name: str) -> str:
    brand = re.sub(r"[^a-z0-9]", "", company_name.casefold())
    for suffix in ("incorporated", "corporation", "company", "limited", "ltd", "llc", "plc", "technologies", "technology", "solutions", "group"):
        brand = re.sub(rf"{suffix}$", "", brand)
    return brand.strip()


def _company_domain_mismatch(company_name: str, website: str) -> bool:
    host = (urlsplit(website).hostname or "").casefold()
    labels = host.removeprefix("www.").split(".")
    domain_brand = labels[-2] if len(labels) >= 2 else labels[0]
    company_brand = _normalized_company_brand(company_name)
    return (
        len(company_brand) >= 5
        and len(domain_brand) >= 5
        and SequenceMatcher(None, company_brand, domain_brand).ratio() < 0.45
    )


def _base_indicators_from_message(analysis_text: str, *, company: str | None, recruiter_name: str | None) -> list[dict]:
    message_analysis = analyze_fraud_message(analysis_text, company_name=company, recruiter_name=recruiter_name)
    indicators = []
    for item in message_analysis["indicators"]:
        category = item["category"]
        if category == "unrealistic_income":
            category = "recruitment_claim"
        if category == "vague_offer":
            category = "company_information"
        indicators.append({**item, "category": category})
    return indicators


def analyze_recruiter(
    *,
    recruiter_name: str | None = None,
    email: str | None = None,
    phone: str | None = None,
    company: str | None = None,
    website: str | None = None,
    message: str | None = None,
) -> dict:
    analysis_text_parts = [message] if message else []
    for label, value in (
        ("Recruiter", recruiter_name),
        ("Recruiter email", email),
        ("Phone", phone),
        ("Company", company),
        ("Website", website),
    ):
        if value:
            analysis_text_parts.append(f"{label}: {value}")
    analysis_text = "\n".join(analysis_text_parts)

    indicators = _base_indicators_from_message(analysis_text, company=company, recruiter_name=recruiter_name)
    seen_categories: set[str] = set()

    def add_indicator(category: str, title: str, explanation: str, evidence: list[str] | None = None) -> None:
        if category in seen_categories:
            return
        indicators.append(_indicator(category, title, explanation, evidence or []))
        seen_categories.add(category)

    if not recruiter_name and not _GENERIC_RECRUITER_RE.search(analysis_text):
        add_indicator(
            "recruiter_identity",
            "Recruiter identity not established",
            "A named recruiter was not provided or identified in the supplied details. This does not establish fraud; confirm who you are speaking with independently.",
            [],
        )

    if not company:
        add_indicator(
            "company_information",
            "Company information not provided",
            "No company name was provided. We could not verify the organization behind the opportunity.",
            [],
        )

    if company and website and _company_domain_mismatch(company, website):
        host = (urlsplit(website).hostname or "").casefold().removeprefix("www.")
        add_indicator(
            "company_domain_mismatch",
            "Company name and website domain differ",
            "The supplied company name and website domain do not closely resemble one another. This heuristic can miss legitimate brand or parent-company domains; verify independently.",
            [f"Company provided: {company}", f"Website domain: {host}"],
        )

    if company and website:
        host = (urlsplit(website).hostname or "").casefold().removeprefix("www.")
        company_brand = _normalized_company_brand(company)
        website_brand = re.sub(r"[^a-z0-9]", "", host)
    else:
        host = ""
        company_brand = ""
        website_brand = ""
    if company_brand and website_brand and company_brand not in website_brand:
        add_indicator(
            "job_company_inconsistency",
            "Recruiter and company details do not align",
            "The supplied recruiter or company information does not clearly align with the website domain. Cross-check the official company profile before sharing information.",
            [f"Company: {company}", f"Website domain: {host}"] if host else [f"Company: {company}"],
        )

    if email:
        email_domain = email.rsplit("@", 1)[-1].casefold()
        if email_domain in _PERSONAL_EMAIL_DOMAINS:
            add_indicator(
                "informal_channel",
                "Personal email address used",
                "The recruiter email uses a personal address, which can be common in informal outreach but should be independently confirmed. This alone does not establish fraud.",
                [f"Email domain: {email_domain}"],
            )
        if website:
            website_host = (urlsplit(website).hostname or "").casefold().removeprefix("www.")
            if website_host and not (email_domain == website_host or email_domain.endswith(f".{website_host}") or website_host.endswith(f".{email_domain}")):
                add_indicator(
                    "email_domain_mismatch",
                    "Recruiter email and website domains differ",
                    "The offered email domain differs from the supplied website domain. Organizations may use multiple domains; verify the relationship through an official contact.",
                    [f"Email domain: {email_domain}", f"Website domain: {website_host}"],
                )

    if message and _SENSITIVE_DETAIL_RE.search(message):
        matches = [
            match.group(0)
            for match in re.finditer(
                r"[^.!?\n]{0,140}(?:personal\s+details|bank\s+details|identity\s+document|passport|aadhaar|aadhar|pan(?:\s+card)?|otp|password|upi\s+pin|cvv|cvc|banking\s+credentials)[^.!?\n]{0,80}",
                message,
                re.IGNORECASE,
            )
        ]
        add_indicator(
            "sensitive_information",
            "Sensitive personal details requested",
            "The message requests sensitive information such as identity documents, banking information, or authentication codes. Verify the request through an official channel before providing anything.",
            [_redact_value(match) for match in matches[:3]],
        )

    if message and _URGENCY_CUE_RE.search(message):
        urgency_matches = [match.group(0) for match in _URGENCY_CUE_RE.finditer(message)]
        add_indicator(
            "urgency_pressure",
            "Urgency or time-pressure tactic",
            "The message pressures you to act quickly or before standard verification. Take time to confirm the opportunity independently before proceeding.",
            urgency_matches[:3],
        )

    if message and _RECRUITMENT_CLAIM_RE.search(message):
        claim_evidence = []
        for pattern in (
            re.compile(r"\b(?:earn\s+[^.!?\n]{0,30}(?:per\s+month|monthly))\b", re.IGNORECASE),
            re.compile(r"\b(?:immediate\s+(?:onboarding|joining|hiring)|no\s+experience|without\s+experience|remote\s+job|work\s+from\s+home)\b", re.IGNORECASE),
        ):
            for match in pattern.finditer(message):
                claim_evidence.append(match.group(0))
        add_indicator(
            "recruitment_claim",
            "Unrealistic or high-pressure recruitment claim",
            "The message uses a high-pressure or unrealistic hiring claim. This is a caution signal and does not confirm that the recruiter is fraudulent; verify the opportunity independently before acting.",
            [_redact_value(item) for item in claim_evidence[:4]],
        )

    if message and _DIRECT_MESSAGE_CHANNEL_RE.search(message):
        channel_evidence = [match.group(0) for match in _DIRECT_MESSAGE_CHANNEL_RE.finditer(message)]
        add_indicator(
            "informal_channel",
            "Informal communication channel requested",
            "The message requests communication through an informal or direct channel. This does not establish fraud, but it warrants independent verification.",
            channel_evidence[:3],
        )

    payment_pattern = re.compile(
        r"\b(?:deposit|pay\s+(?:a\s+)?(?:small\s+)?(?:processing|registration|security|document)\s+(?:fee|amount)|quick\s+deposit|deposit\s+before\s+your\s+interview)\b",
        re.IGNORECASE,
    )
    if message and payment_pattern.search(message):
        payment_matches = [
            _redact_value(match.group(0))
            for match in re.finditer(
                r"[^.!?\n]{0,120}(?:deposit|processing\s+fee|registration\s+fee|security\s+fee|quick\s+deposit)[^.!?\n]{0,80}",
                message,
                re.IGNORECASE,
            )
        ]
        add_indicator(
            "payment_request",
            "Recruitment payment request",
            "The message appears to request an advance payment or deposit before a formal hiring process. Verify the reason and payment method independently before sending anything.",
            payment_matches[:3],
        )

    combined = {}
    for item in indicators:
        category = item["category"]
        if category == "payment_request":
            combined[category] = item
        elif category == "suspicious_payment_method":
            combined["payment_request"] = {**item, "category": "payment_request"}
        elif category == "unrealistic_income":
            combined["recruitment_claim"] = {**item, "category": "recruitment_claim"}
        elif category == "vague_offer":
            combined["company_information"] = {**item, "category": "company_information"}
        else:
            combined[category] = item

    indicators = list(combined.values())
    score = min(sum(item["score_contribution"] for item in indicators), 100)
    risk_level = "low"
    for threshold, level in RISK_THRESHOLDS:
        if score >= threshold:
            risk_level = level

    categories = {item["category"] for item in indicators}
    recommendations = [
        "Visit the company's official website manually and check its careers page.",
        "Confirm recruiter identity through contact details obtained from the official company site.",
    ]
    if "email_domain_mismatch" in categories or "company_domain_mismatch" in categories or "job_company_inconsistency" in categories:
        recommendations.append("Ask the organization to confirm which email and website domains it uses.")
    if "payment_request" in categories or "suspicious_payment_method" in categories:
        recommendations.append("Do not pay unexpected recruitment fees or transfer money to an individual account.")
    if "sensitive_information" in categories:
        recommendations.append("Do not share OTPs, UPI PINs, passwords, CVV, or banking credentials.")
    if "informal_channel" in categories:
        recommendations.append("Verify the request outside the exclusive messaging channel before responding.")
    if "suspicious_link" in categories:
        recommendations.append("Inspect the destination link carefully and navigate to the official website by typing the URL yourself.")

    return {
        "risk_score": score,
        "risk_level": risk_level,
        "indicators": indicators,
        "evidence": [
            {"category": item["category"], "text": evidence}
            for item in indicators
            for evidence in item.get("evidence", [])
        ],
        "summary": RISK_SUMMARIES[risk_level],
        "recommendations": list(dict.fromkeys(recommendations)),
        "verification_steps": VERIFICATION_STEPS.copy(),
    }