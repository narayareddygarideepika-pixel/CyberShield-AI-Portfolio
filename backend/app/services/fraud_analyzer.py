import re

from app.services.job_offer_analyzer import redact_sensitive_values
from app.services.phishing_analyzer import InvalidURL, analyze_url

MAX_CONTENT_LENGTH = 10_000
RISK_THRESHOLDS = ((25, "medium"), (50, "high"), (75, "critical"))

SCORING = {
    "payment_request": (22, "high"),
    "suspicious_payment_method": (18, "medium"),
    "guaranteed_employment": (16, "high"),
    "unrealistic_income": (13, "medium"),
    "urgency_pressure": (9, "low"),
    "sensitive_information": (23, "high"),
    "informal_channel": (7, "low"),
    "software_or_remote_access": (22, "high"),
    "suspicious_link": (12, "medium"),
    "vague_offer": (5, "low"),
}

RISK_SUMMARIES = {
    "low": "Few fraud indicators were detected. This text-only result does not verify the sender or offer.",
    "medium": "Some suspicious indicators were detected. Verify the details independently before proceeding.",
    "high": "Several suspicious indicators were detected. Verify the opportunity independently before sharing information or sending money.",
    "critical": "Multiple serious fraud indicators were detected. Do not send money or share authentication details until you have independently verified the request.",
}

_EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
_URL_RE = re.compile(r"\b(?:https?://|www\.)[^\s<>\"')\]]+", re.IGNORECASE)
_PAYMENT_PATTERNS = (
    re.compile(r"\b(?:pay|send|transfer|deposit|wire)\b[^.!?\n]{0,100}\b(?:fee|fees|deposit|payment|money|charge)\b", re.IGNORECASE),
    re.compile(r"\b(?:registration|application|training|security|processing|document\s+verification|joining)\s+(?:fee|fees|charge|deposit)\b[^.!?\n]{0,55}\b(?:pay|send|transfer|required|today|before)\b", re.IGNORECASE),
    re.compile(r"\b(?:payment|fee)\b[^.!?\n]{0,65}\b(?:before employment|before joining|to confirm|to release|to receive)\b", re.IGNORECASE),
    re.compile(
        r"\b(?:pay|send|transfer|deposit)\b"
        r"[^.!?\n]{0,80}\b(?:fee|fees|payment|money|amount|charge)\b"
        r"[^.!?\n]{0,60}\b(?:claim|release)\b"
        r"[^.!?\n]{0,40}\b(?:prize|reward|winnings?|lottery(?:\s+benefits?)?)\b",
        re.IGNORECASE,
    ),
)
_PAYMENT_METHOD_PATTERNS = (
    re.compile(r"\b(?:buy|purchase|send|pay with|pay by|transfer via)\b[^.!?\n]{0,70}\b(?:gift\s+cards?|bitcoin|ethereum|crypto(?:currency)?|personal\s+account|wallet)\b", re.IGNORECASE),
    re.compile(r"\b(?:send|transfer|deposit)\b[^.!?\n]{0,70}\b(?:personal\s+bank\s+account|individual\s+account|crypto\s+wallet)\b", re.IGNORECASE),
)
_GUARANTEE_PATTERNS = (
    re.compile(r"\b(?:guaranteed?|assured)\s+(?:job|placement|employment|selection|salary)\b", re.IGNORECASE),
    re.compile(r"\bselected\s+without\s+(?:an?\s+)?interview\b|\b100\s*%\s+(?:job|placement)\s+guarantee\b", re.IGNORECASE),
)
_URGENCY_PATTERNS = (
    re.compile(r"\b(?:pay\s+now|act\s+immediately|today\s+only|final\s+warning|limited\s+seats)\b", re.IGNORECASE),
    re.compile(r"\b(?:offer|selection)\s+expires?\s+today\b|\brespond\s+within\s+\d+\s+minutes?\b", re.IGNORECASE),
    re.compile(r"\b(?:pay|send|transfer|respond)\b[^.!?\n]{0,60}\b(?:today|immediately|right\s+now)\b", re.IGNORECASE),
)
_SENSITIVE_PATTERNS = (
    re.compile(r"\b(?:send|share|provide|submit|upload|enter|give)\b[^.!?\n]{0,80}\b(?:otp|one[- ]time\s+password|password|upi\s+pin|cvv|cvc|bank\s+credentials|bank\s+details)\b", re.IGNORECASE),
    re.compile(r"\b(?:send|share|provide|submit|upload|enter|give)\b[^.!?\n]{0,80}\b(?:aadhaar|aadhar|pan(?:\s+card)?|passport|identity\s+document|debit\s+card|credit\s+card)\b", re.IGNORECASE),
)
_CHANNEL_PATTERNS = (
    re.compile(r"\b(?:whatsapp|telegram)[- ]only\b|\bonly\s+(?:through|via|on)\s+(?:whatsapp|telegram)\b", re.IGNORECASE),
    re.compile(r"\b(?:contact|message|reply)\s+(?:me|us)?\s*(?:only\s*)?(?:on|via|through)\s+(?:whatsapp|telegram)\b", re.IGNORECASE),
)
_REMOTE_PATTERNS = (
    re.compile(r"\b(?:install|download)\b[^.!?\n]{0,70}\b(?:apk|exe|software|application|app)\b", re.IGNORECASE),
    re.compile(r"\b(?:install|use|connect\s+(?:through|via|with))\b[^.!?\n]{0,60}\b(?:anydesk|teamviewer|ultraviewer|rustdesk|remote\s+desktop|quick\s+assist)\b", re.IGNORECASE),
    re.compile(r"\bdisable\s+(?:your\s+)?(?:antivirus|security|firewall)\b|\b(?:share|give)\s+(?:your\s+)?screen\b|\bremote\s+access\b", re.IGNORECASE),
)
_NO_EXPERIENCE_RE = re.compile(r"\b(?:no\s+experience|without\s+experience|fresher|no\s+skills?\s+required)\b", re.IGNORECASE)
_INCOME_RE = re.compile(r"(?:₹|\b(?:rs\.?|inr)\s*|\$)\s*(\d[\d,]*(?:\.\d+)?)\s*(?:per\s+month|a\s+month|/\s*month|monthly|per\s+week|weekly)", re.IGNORECASE)
_HIGH_INCOME_CLAIM_RE = re.compile(r"\b(?:earn\s+huge\s+(?:amount|money)|easy\s+money|huge\s+income)\b", re.IGNORECASE)
_COMPANY_RE = re.compile(r"\b(?:incorporated|corporation|company|limited|ltd\.?|llc|plc|technologies|solutions|group)\b", re.IGNORECASE)
_ROLE_RE = re.compile(r"\b(?:intern(?:ship)?|engineer|developer|analyst|manager|designer|sales|support|assistant|associate|position|role)\b", re.IGNORECASE)
_NEGATION_RE = re.compile(r"\b(?:no|not|never|without|do\s+not|don['’]t)\b[^.!?\n]{0,60}$", re.IGNORECASE)


def _safe_evidence(value: str) -> str:
    return redact_sensitive_values(value.strip())[:180]


def _matches(content: str, patterns: tuple[re.Pattern[str], ...]) -> list[str]:
    matches = []
    seen = set()
    for pattern in patterns:
        for match in pattern.finditer(content):
            preceding_text = re.split(r"[.!?\n]", content[max(0, match.start() - 64) : match.start()])[-1]
            if _NEGATION_RE.search(preceding_text):
                continue
            evidence = _safe_evidence(match.group(0))
            key = re.sub(r"\s+", " ", evidence.casefold())
            if evidence and key not in seen:
                seen.add(key)
                matches.append(evidence)
    return matches[:4]


def _indicator(category: str, title: str, evidence: list[str], explanation: str) -> dict:
    score, severity = SCORING[category]
    return {
        "category": category,
        "title": title,
        "severity": severity,
        "score_contribution": score,
        "explanation": explanation,
        "evidence": evidence,
    }


def _email_indicators(content: str) -> list[str]:
    personal_domains = {"gmail.com", "yahoo.com", "outlook.com", "hotmail.com", "live.com", "icloud.com", "proton.me"}
    evidence = []
    for address in dict.fromkeys(_EMAIL_RE.findall(content)):
        domain = address.rsplit("@", 1)[-1].casefold()
        if domain in personal_domains:
            evidence.append(f"***@{domain}")
    return evidence[:3]


def _income_evidence(content: str) -> list[str]:
    evidence = []
    no_experience = _NO_EXPERIENCE_RE.search(content)
    for match in _INCOME_RE.finditer(content):
        try:
            amount = float(match.group(1).replace(",", ""))
        except ValueError:
            continue
        currency = content[match.start() : match.start() + 4]
        if amount >= (10_000 if "$" in currency else 50_000) and no_experience:
            evidence.extend((_safe_evidence(match.group(0)), _safe_evidence(no_experience.group(0))))
    claim = _HIGH_INCOME_CLAIM_RE.search(content)
    if claim:
        evidence.append(_safe_evidence(claim.group(0)))
    return list(dict.fromkeys(evidence))[:4]


def _link_indicators(content: str) -> list[str]:
    evidence = []
    for match in _URL_RE.finditer(content):
        raw_url = match.group(0).rstrip(".,;:!?)]}")
        try:
            result = analyze_url(raw_url)
        except InvalidURL:
            continue
        if result["risk_score"] >= 12:
            evidence.append(result["url"])
    return list(dict.fromkeys(evidence))[:3]


def analyze_fraud_message(
    content: str,
    *,
    company_name: str | None = None,
    recruiter_name: str | None = None,
    job_role: str | None = None,
) -> dict:
    indicators = []
    category_patterns = (
        ("payment_request", "Recruitment payment request", _PAYMENT_PATTERNS, "The message appears to request a recruitment-related payment. Verify the employer and fee independently before sending money."),
        ("suspicious_payment_method", "Unusual payment method", _PAYMENT_METHOD_PATTERNS, "The message refers to a payment method commonly used to make transfers difficult to reverse. Verify the request independently."),
        ("guaranteed_employment", "Guaranteed employment claim", _GUARANTEE_PATTERNS, "The message promises guaranteed selection or employment. Verify the hiring process with the organization through an independent channel."),
        ("urgency_pressure", "Urgency or pressure tactic", _URGENCY_PATTERNS, "The message pressures you to act quickly. Take time to verify the offer before proceeding."),
        ("sensitive_information", "Sensitive information request", _SENSITIVE_PATTERNS, "The message requests sensitive identity, financial, or authentication information. Verify the organization and secure submission process first."),
        ("informal_channel", "Informal communication channel", _CHANNEL_PATTERNS, "The message appears to rely on an informal or exclusive contact channel. This alone does not establish fraud; confirm the sender independently."),
        ("software_or_remote_access", "Software or remote-access request", _REMOTE_PATTERNS, "The message asks you to install software, disable protections, share a screen, or allow remote access. Do not proceed until you verify the request independently."),
    )
    for category, title, patterns, explanation in category_patterns:
        evidence = _matches(content, patterns)
        if evidence:
            indicators.append(_indicator(category, title, evidence, explanation))

    income = _income_evidence(content)
    if income:
        indicators.append(_indicator(
            "unrealistic_income",
            "Income claim needs independent verification",
            income,
            "The income claim is combined with limited experience or an easy-money promise. This claim may warrant independent verification.",
        ))

    payment_channel_evidence = _email_indicators(content)
    if payment_channel_evidence:
        indicators.append(_indicator(
            "informal_channel",
            "Personal email address used",
            payment_channel_evidence,
            "A personal email provider appears in the message. Some small organizations use these accounts; verify the sender independently.",
        ))

    link_evidence = _link_indicators(content)
    if link_evidence:
        indicators.append(_indicator(
            "suspicious_link",
            "Suspicious link structure",
            link_evidence,
            "A link in the message has structural warning signs. It was not opened or checked against an external reputation service.",
        ))

    missing = []
    if not company_name and not _COMPANY_RE.search(content):
        missing.append("company information not provided")
    if not job_role and not _ROLE_RE.search(content):
        missing.append("job role not identified")
    if not recruiter_name and not re.search(r"\b(?:recruiter|hiring manager|talent partner)\b", content, re.IGNORECASE):
        missing.append("recruiter identity not established")
    if missing:
        indicators.append(_indicator(
            "vague_offer",
            "Offer details are incomplete",
            [],
            f"{'; '.join(missing).capitalize()}. We could not verify this information.",
        ))

    score = min(sum(item["score_contribution"] for item in indicators), 100)
    risk_level = "low"
    for threshold, level in RISK_THRESHOLDS:
        if score >= threshold:
            risk_level = level
    categories = {item["category"] for item in indicators}

    recommendations = [
        "Verify the company and role through an independently obtained official contact.",
        "Do not treat this text-only analysis as proof that a person or company is fraudulent.",
    ]
    if "payment_request" in categories or "suspicious_payment_method" in categories:
        recommendations.insert(0, "Do not send money or gift cards until the opportunity and payment request are independently verified.")
    if "sensitive_information" in categories:
        recommendations.append("Never share an OTP, UPI PIN, password, CVV, or banking credentials with a recruiter.")
    if "suspicious_link" in categories:
        recommendations.append("Inspect links independently and navigate to official sites by typing their known address.")
    if "software_or_remote_access" in categories:
        recommendations.append("Do not install unknown software, disable protections, share your screen, or grant remote access for recruitment.")
    recommendations = list(dict.fromkeys(recommendations))

    return {
        "risk_score": score,
        "risk_level": risk_level,
        "indicators": indicators,
        "evidence": [
            {"category": item["category"], "text": quote}
            for item in indicators
            for quote in item["evidence"]
        ],
        "summary": RISK_SUMMARIES[risk_level],
        "recommendations": recommendations,
        "verification_steps": [
            "Verify the company using its official website and careers page.",
            "Confirm recruiter identity through an independently obtained contact channel.",
            "Do not pay unexpected recruitment fees.",
            "Never share an OTP, UPI PIN, password, CVV, or banking credentials.",
        ],
    }