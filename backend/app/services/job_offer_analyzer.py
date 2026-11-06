import re
from dataclasses import dataclass
from difflib import SequenceMatcher
from urllib.parse import urlparse


MAX_CONTENT_LENGTH = 10_000

RISK_LEVELS = (
    (25, "medium"),
    (50, "high"),
    (75, "critical"),
)

SCORING = {
    "payment_request": {"base": 22, "additional": 3, "cap": 30, "severity": "high"},
    "guaranteed_employment": {"base": 16, "additional": 2, "cap": 22, "severity": "high"},
    "unrealistic_offer": {"base": 12, "additional": 2, "cap": 18, "severity": "medium"},
    "urgency_pressure": {"base": 10, "additional": 2, "cap": 16, "severity": "medium"},
    "sensitive_information": {"base": 18, "additional": 3, "cap": 30, "severity": "high"},
    "communication_channel": {"base": 8, "additional": 2, "cap": 14, "severity": "low"},
    "company_information": {"base": 4, "additional": 2, "cap": 10, "severity": "low"},
    "link_structure": {"base": 9, "additional": 3, "cap": 18, "severity": "medium"},
    "software_installation": {"base": 23, "additional": 3, "cap": 30, "severity": "high"},
}

RISK_DESCRIPTIONS = {
    "low": "Few warning indicators were detected. Continue normal verification.",
    "medium": "Some warning indicators were detected. Verify the employer and offer before proceeding.",
    "high": "Several significant warning indicators were detected. Verify the opportunity independently before sharing information or making payments.",
    "critical": "Multiple serious warning indicators were detected. Do not make payments or share sensitive credentials until the opportunity has been independently verified.",
}

VERIFICATION_STEPS = [
    "Verify the company website independently.",
    "Check whether the job appears on the company's official careers page.",
    "Check the recruiter email domain against the official company domain.",
    "Confirm recruiter identity using contact details obtained independently.",
    "Never share an OTP, password, UPI PIN, CVV, or banking credentials.",
    "Do not pay unexpected recruitment fees.",
    "Inspect suspicious links before opening them.",
]

_URL_RE = re.compile(r"\b(?:https?://|www\.)[^\s<>\"')\]]+", re.IGNORECASE)
_EMAIL_RE = re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE)
_SECRET_VALUE_RE = re.compile(
    r"(?i)\b(one[- ]time password|otp|upi pin|pin|cvv|cvc|password|passcode)\b"
    r"(\s*(?:is|:|=)\s*)[A-Z0-9!@#$%^&*_-]{3,}"
)
_AADHAAR_VALUE_RE = re.compile(r"(?i)\b(?:aadhaar|aadhar)(?:\s+(?:number|no\.?))?\s*[:#-]?\s*\d(?:[\s-]*\d){11}\b")
_PAN_VALUE_RE = re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b", re.IGNORECASE)
_LONG_NUMBER_RE = re.compile(r"(?<!\d)(?:\+?\d[\d\s().-]{8,}\d)(?!\d)")

_PAYMENT_PATTERNS = (
    re.compile(
        r"\b(?:pay|payment|send|transfer|deposit)\b[^.!?\n]{0,100}\b(?:fee|fees|charge|deposit)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:pay|payment|send|submit|transfer|deposit|must\s+pay|required\s+to\s+pay)\b"
        r"[^.!?\n]{0,85}\b(?:registration|application|interview|security|training|document\s+verification|"
        r"processing|onboarding|placement|recruitment|joining)\s+(?:fee|fees|charge|deposit)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:registration|application|interview|security|training|document\s+verification|"
        r"processing|onboarding|placement|recruitment|joining)\s+(?:fee|fees|charge|deposit)\b"
        r"[^.!?\n]{0,50}\b(?:must\s+be\s+paid|required|pay\s+before)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:pay|send|transfer|deposit)\b[^.!?\n]{0,80}\b(?:before|prior\s+to|to\s+(?:receive|secure|guarantee|confirm))\b"
        r"[^.!?\n]{0,50}\b(?:job|employment|offer|interview|placement|joining)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:buy|purchase|pay|send|transfer|accept)\b[^.!?\n]{0,60}\b(?:gift\s+cards?|bitcoin|ethereum|cryptocurrency|crypto)\b",
        re.IGNORECASE,
    ),
)
_NEGATED_ACTION_RE = re.compile(r"\b(?:never|do\s+not|don['’]t|no|without)\b[^.!?\n]{0,48}$", re.IGNORECASE)
_GUARANTEE_PATTERNS = (
    re.compile(r"\bguaranteed?\s+(?:job|placement|employment|salary|selection|offer)\b", re.IGNORECASE),
    re.compile(r"\b(?:100\s*%|one\s+hundred\s+percent)\s+(?:job|placement|employment)\s+guarantee\b", re.IGNORECASE),
    re.compile(r"\b(?:assured|guaranteed)\s+(?:employment|selection|salary)\b", re.IGNORECASE),
    re.compile(r"\bselected\s+without\s+(?:an?\s+)?interview\b", re.IGNORECASE),
    re.compile(r"\b(?:no|without)\s+(?:interview|normal\s+selection\s+process)\b", re.IGNORECASE),
    re.compile(r"\bimmediate\s+joining\b", re.IGNORECASE),
)
_URGENCY_PATTERNS = (
    re.compile(r"\bact\s+immediately\b|\bact\s+now\b", re.IGNORECASE),
    re.compile(r"\b(?:today\s+only|offer\s+expires?\s+today|selection\s+expires?)\b", re.IGNORECASE),
    re.compile(r"\bpay\s+now\b|\bimmediate\s+payment\s+(?:required|needed)\b", re.IGNORECASE),
    re.compile(r"\blimited\s+seats\b|\bfinal\s+warning\b", re.IGNORECASE),
    re.compile(r"\brespond\s+within\s+(?:\d+\s*)?(?:minutes?|hours?)\b", re.IGNORECASE),
    re.compile(r"\baccount\s+will\s+be\s+closed\b", re.IGNORECASE),
)
_SENSITIVE_PATTERNS = (
    re.compile(
        r"\b(?:send|share\w*|provide|submit|upload|enter|give|forward|ask(?:ed)?\s+for|request(?:ed)?\s+for)\b"
        r"[^.!?\n]{0,70}\b(?:aadhaar|aadhar|pan(?:\s+card)?|passport|identity\s+document|id\s+proof|driver'?s\s+licen[cs]e)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:send|share\w*|provide|submit|upload|enter|give|forward|ask(?:ed)?\s+for|request(?:ed)?\s+for)\b"
        r"[^.!?\n]{0,70}\b(?:bank\s+(?:account|details|credentials)|debit\s+card|credit\s+card|account\s+number)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:send|share\w*|provide|submit|upload|enter|give|forward|ask(?:ed)?\s+for|request(?:ed)?\s+for)\b"
        r"[^.!?\n]{0,70}\b(?:otp|one[- ]time password|upi\s+pin|password|passcode|cvv|cvc|banking\s+credentials)\b",
        re.IGNORECASE,
    ),
    re.compile(
        r"\b(?:aadhaar|aadhar|pan(?:\s+card)?|passport|identity\s+document|bank\s+details|debit\s+card|credit\s+card|"
        r"otp|one[- ]time password|upi\s+pin|password|passcode|cvv|cvc)\b"
        r"[^.!?\n]{0,45}\b(?:required|requested|needed|must\s+be\s+shared|must\s+be\s+provided)\b",
        re.IGNORECASE,
    ),
)
_SOFTWARE_PATTERNS = (
    re.compile(r"\b(?:install|download)\b[^.!?\n]{0,70}\b(?:apk|exe|software|application|app)\b", re.IGNORECASE),
    re.compile(
        r"\b(?:install|download|use|connect\s+(?:through|via|with)|join\s+(?:through|via|with))\b"
        r"[^.!?\n]{0,70}\b(?:anydesk|teamviewer|ultraviewer|rustdesk|remote\s+desktop|quick\s+assist)\b",
        re.IGNORECASE,
    ),
    re.compile(r"\bdisable\s+(?:your\s+)?(?:antivirus|anti-virus|security|firewall)\b", re.IGNORECASE),
    re.compile(r"\b(?:share|give)\s+(?:your\s+)?screen\b", re.IGNORECASE),
    re.compile(r"\bremote\s+access\b", re.IGNORECASE),
)
_NO_EXPERIENCE_RE = re.compile(r"\b(?:no\s+experience|without\s+experience|fresher|no\s+skills?\s+required)\b", re.IGNORECASE)
_HIGH_MONTHLY_INCOME_RE = re.compile(
    r"(?:₹|\b(?:rs\.?|inr)\s*|\$)\s*(\d[\d,]*(?:\.\d+)?)\s*(?:per\s+month|a\s+month|/\s*month|monthly|per\s+week|weekly)",
    re.IGNORECASE,
)
_EASY_INCOME_RE = re.compile(r"\b(?:earn\s+huge\s+(?:amount|money)|easy\s+money|huge\s+income)\b", re.IGNORECASE)
_NO_SKILLS_RE = re.compile(r"\bno\s+skills?\s+required\b", re.IGNORECASE)
_HIGH_INCOME_WORDS_RE = re.compile(r"\b(?:salary|income|earn|earning|paid)\b", re.IGNORECASE)
_ROLE_RE = re.compile(
    r"\b(?:software|data|marketing|engineering|developer|design|analyst|intern(?:ship)?|manager|"
    r"assistant|associate|sales|support|research|accountant|teacher|consultant|position|job\s+role)\b",
    re.IGNORECASE,
)
_COMPANY_RE = re.compile(r"\b(?:incorporated|corporation|company|limited|ltd\.?|llc|plc|technologies|solutions|group)\b", re.IGNORECASE)
_CHANNEL_PATTERNS = (
    re.compile(r"\b(?:whatsapp|telegram)[- ]only\b|\bonly\s+(?:through|via|on)\s+(?:whatsapp|telegram)\b", re.IGNORECASE),
    re.compile(r"\b(?:contact|message|reply)\s+(?:me|us)?\s*(?:only\s*)?(?:on|via|through)\s+(?:whatsapp|telegram)\b", re.IGNORECASE),
    re.compile(r"\b(?:dear|hello)\s+candidate\b|\bselected\s+candidate\b", re.IGNORECASE),
)
_SHORTENER_DOMAINS = {"bit.ly", "t.co", "tinyurl.com", "goo.gl", "is.gd", "cutt.ly", "rb.gy", "ow.ly"}
_SUSPICIOUS_QUERY_RE = re.compile(r"(?:redirect|return|continue|token|session|login)=", re.IGNORECASE)


@dataclass(frozen=True)
class IndicatorConfig:
    category: str
    title: str
    explanation: str


_CONFIGS = {
    "payment_request": IndicatorConfig(
        "payment_request",
        "Recruitment payment request",
        "The message requests a recruitment-related payment or payment method. Legitimate processes vary, but unexpected fees before employment should be independently verified.",
    ),
    "guaranteed_employment": IndicatorConfig(
        "guaranteed_employment",
        "Guaranteed employment claim",
        "The message promises guaranteed selection or employment, or describes skipping normal hiring steps. Verify the process with the employer directly.",
    ),
    "unrealistic_offer": IndicatorConfig(
        "unrealistic_offer",
        "Unusually strong income claim",
        "The income claim is combined with little experience or an easy-money promise. This claim may warrant independent verification.",
    ),
    "urgency_pressure": IndicatorConfig(
        "urgency_pressure",
        "Urgency or pressure tactic",
        "The message pressures you to act or pay quickly. Take time to verify the opportunity through an independent channel.",
    ),
    "sensitive_information": IndicatorConfig(
        "sensitive_information",
        "Sensitive information request",
        "The message asks for identity, financial, or authentication information. Some legitimate employers may request identity documents during formal onboarding. Verify the employer, reason, and secure submission method before sharing sensitive information.",
    ),
    "communication_channel": IndicatorConfig(
        "communication_channel",
        "Unverified communication channel",
        "The message appears to rely on a personal or informal contact channel. This alone does not determine legitimacy; confirm the recruiter independently.",
    ),
    "company_information": IndicatorConfig(
        "company_information",
        "Company or role details are incomplete",
        "Some company, website, or role details were not provided in the message or optional fields. We could not verify this information.",
    ),
    "link_structure": IndicatorConfig(
        "link_structure",
        "Link structure warrants review",
        "The link has structural characteristics that should be checked before opening. This text-only check does not determine whether a URL is malicious.",
    ),
    "software_installation": IndicatorConfig(
        "software_installation",
        "Software or remote-access request",
        "The message asks you to install software, share a screen, or allow remote access. Do not grant access or disable protections unless you have independently verified the request.",
    ),
}


def redact_sensitive_values(text: str) -> str:
    """Remove labelled credentials and common identity/financial number formats before persistence."""
    redacted = _SECRET_VALUE_RE.sub(r"\1\2[redacted]", text)
    redacted = _AADHAAR_VALUE_RE.sub("[redacted identity number]", redacted)
    redacted = _PAN_VALUE_RE.sub("[redacted identity number]", redacted)
    redacted = _LONG_NUMBER_RE.sub("[redacted number]", redacted)
    return _EMAIL_RE.sub("[redacted email]", redacted)


def _safe_evidence(text: str) -> str:
    quote = redact_sensitive_values(text).strip()
    if len(quote) > 180:
        quote = quote[:177].rstrip() + "..."
    return quote


def _is_negated_payment(content: str, start: int) -> bool:
    prefix = content[max(0, start - 48) : start]
    sentence_prefix = re.split(r"[.!?\n]", prefix)[-1]
    return bool(_NEGATED_ACTION_RE.search(sentence_prefix))


def _collect_matches(content: str, patterns: tuple[re.Pattern[str], ...]) -> list[str]:
    evidence: list[str] = []
    seen: set[str] = set()
    for pattern in patterns:
        for match in pattern.finditer(content):
            if _is_negated_payment(content, match.start()):
                continue
            quote = _safe_evidence(match.group(0))
            normalized = re.sub(r"\s+", " ", quote.casefold()).strip()
            if quote and normalized not in seen:
                evidence.append(quote)
                seen.add(normalized)
    return evidence[:4]


def _unrealistic_evidence(content: str) -> list[str]:
    evidence: list[str] = []
    no_experience = _NO_EXPERIENCE_RE.search(content)
    for match in _HIGH_MONTHLY_INCOME_RE.finditer(content):
        amount_text = match.group(1).replace(",", "")
        try:
            amount = float(amount_text)
        except ValueError:
            continue
        currency = content[match.start() : match.start() + 4].lower()
        threshold = 10_000 if "$" in currency else 50_000
        if amount >= threshold and no_experience:
            evidence.extend((_safe_evidence(match.group(0)), _safe_evidence(no_experience.group(0))))

    easy_claim = _EASY_INCOME_RE.search(content)
    if easy_claim and _HIGH_INCOME_WORDS_RE.search(content):
        evidence.extend((_safe_evidence(easy_claim.group(0)),))
    if _NO_SKILLS_RE.search(content) and _HIGH_INCOME_WORDS_RE.search(content):
        evidence.extend((_safe_evidence(_NO_SKILLS_RE.search(content).group(0)),))

    unique: list[str] = []
    seen: set[str] = set()
    for item in evidence:
        key = item.casefold()
        if item and key not in seen:
            unique.append(item)
            seen.add(key)
    return unique[:4]


def _personal_email_evidence(content: str, recruiter_email: str | None) -> list[str]:
    candidates = _EMAIL_RE.findall(content)
    if recruiter_email:
        candidates.append(recruiter_email)
    personal_domains = {
        "gmail.com", "yahoo.com", "yahoo.co.uk", "outlook.com", "hotmail.com", "live.com",
        "icloud.com", "proton.me", "protonmail.com", "aol.com",
    }
    evidence = []
    for address in dict.fromkeys(candidates):
        domain = address.rsplit("@", 1)[-1].casefold()
        if domain in personal_domains:
            evidence.append(f"***@{domain}")
    return evidence[:4]


def _url_evidence(content: str, company_name: str | None) -> list[str]:
    evidence: list[str] = []
    for match in _URL_RE.finditer(content):
        raw_url = match.group(0).rstrip(".,;:!?)]}")
        parse_value = raw_url if "://" in raw_url else f"https://{raw_url}"
        parsed = urlparse(parse_value)
        host = (parsed.hostname or "").casefold().rstrip(".")
        if not host:
            continue
        clues = []
        if parsed.scheme == "http":
            clues.append("uses HTTP rather than HTTPS")
        if host in _SHORTENER_DOMAINS:
            clues.append("uses a URL-shortening domain")
        if host.count(".") >= 3:
            clues.append("contains several subdomains")
        if re.fullmatch(r"\d{1,3}(?:\.\d{1,3}){3}", host):
            clues.append("uses a numeric IP address as the host")
        if host.startswith("xn--") or ".xn--" in host:
            clues.append("uses an internationalized/punycode domain")
        if _SUSPICIOUS_QUERY_RE.search(parsed.query):
            clues.append("contains a redirect, login, or token-like query parameter")
        if company_name:
            brand = re.sub(r"[^a-z0-9]", "", company_name.casefold())
            domain_label = re.sub(r"[^a-z0-9]", "", host.split(".")[-2] if "." in host else host)
            if len(brand) >= 5 and domain_label and SequenceMatcher(None, brand, domain_label).ratio() < 0.45:
                clues.append("does not clearly match the supplied company name")
        if clues:
            evidence.append(_safe_evidence(raw_url))
    return list(dict.fromkeys(evidence))[:4]


def _make_indicator(category: str, evidence: list[str], score_override: int | None = None) -> dict:
    config = _CONFIGS[category]
    scoring = SCORING[category]
    score = score_override or min(
        scoring["base"] + max(0, len(evidence) - 1) * scoring["additional"],
        scoring["cap"],
    )
    return {
        "category": category,
        "title": config.title,
        "severity": scoring["severity"],
        "score_contribution": score,
        "explanation": config.explanation,
        "evidence": evidence,
    }


def _company_information_evidence(
    content: str,
    company_name: str | None,
    company_website: str | None,
    job_role: str | None,
) -> list[str]:
    missing = []
    if not company_name and not _COMPANY_RE.search(content):
        missing.append("Company name not provided")
    if not job_role and not _ROLE_RE.search(content):
        missing.append("Job role not identified")
    if not company_website and not _URL_RE.search(content):
        missing.append("Official website not provided")
    return missing


def _recommendations(indicator_categories: set[str], sensitive_has_credentials: bool) -> list[str]:
    recommendations = [
        "Verify the job on the company's official careers page.",
        "Contact the company using contact details obtained independently.",
    ]
    if "payment_request" in indicator_categories:
        recommendations.insert(0, "Do not send money until the employer and any stated fee are independently verified.")
    if "sensitive_information" in indicator_categories:
        if sensitive_has_credentials:
            recommendations.append("Do not share OTPs, UPI PINs, passwords, CVV, or banking credentials with a recruiter.")
        else:
            recommendations.append("Some employers request identity documents during formal onboarding; verify the employer, reason, and secure submission method first.")
    if "communication_channel" in indicator_categories:
        recommendations.append("Verify the recruiter through the company's independently obtained official contact channel.")
    if "link_structure" in indicator_categories:
        recommendations.append("Check the destination domain independently before opening the link or entering information.")
    if "urgency_pressure" in indicator_categories:
        recommendations.append("Pause before acting on deadlines or pressure; confirm the offer directly with the employer.")
    if "software_installation" in indicator_categories:
        recommendations.append("Do not install unknown files, disable security software, share your screen, or grant remote access for recruitment.")
    if "company_information" in indicator_categories:
        recommendations.append("Ask for the legal company name, role description, and official website before proceeding.")
    return list(dict.fromkeys(recommendations))


def analyze_job_offer(
    content: str,
    *,
    company_name: str | None = None,
    recruiter_name: str | None = None,
    recruiter_email: str | None = None,
    company_website: str | None = None,
    job_role: str | None = None,
) -> dict:
    indicators = []

    categories = (
        ("payment_request", _collect_matches(content, _PAYMENT_PATTERNS)),
        ("guaranteed_employment", _collect_matches(content, _GUARANTEE_PATTERNS)),
        ("urgency_pressure", _collect_matches(content, _URGENCY_PATTERNS)),
        ("sensitive_information", _collect_matches(content, _SENSITIVE_PATTERNS)),
        ("software_installation", _collect_matches(content, _SOFTWARE_PATTERNS)),
        ("communication_channel", _collect_matches(content, _CHANNEL_PATTERNS)),
    )
    for category, evidence in categories:
        if evidence:
            indicators.append(_make_indicator(category, evidence))

    unrealistic = _unrealistic_evidence(content)
    if unrealistic:
        indicators.append(_make_indicator("unrealistic_offer", unrealistic))

    personal_emails = _personal_email_evidence(content, recruiter_email)
    if personal_emails:
        existing = next((item for item in indicators if item["category"] == "communication_channel"), None)
        if existing:
            merged = list(dict.fromkeys(existing["evidence"] + personal_emails))[:4]
            existing["evidence"] = merged
            existing["score_contribution"] = min(
                SCORING["communication_channel"]["base"]
                + max(0, len(merged) - 1) * SCORING["communication_channel"]["additional"],
                SCORING["communication_channel"]["cap"],
            )
        else:
            indicators.append(_make_indicator("communication_channel", personal_emails))

    company_missing = _company_information_evidence(content, company_name, company_website, job_role)
    if company_missing:
        scoring = SCORING["company_information"]
        contribution = min(
            scoring["base"] + max(0, len(company_missing) - 1) * scoring["additional"],
            scoring["cap"],
        )
        indicator = _make_indicator("company_information", [], score_override=contribution)
        indicator["explanation"] = f"Not provided: {', '.join(company_missing)}. {indicator['explanation']}"
        indicators.append(indicator)

    url_evidence = _url_evidence(content, company_name)
    if url_evidence:
        indicators.append(_make_indicator("link_structure", url_evidence))

    score = min(sum(item["score_contribution"] for item in indicators), 100)
    risk_level = "low"
    for threshold, level in RISK_LEVELS:
        if score >= threshold:
            risk_level = level
    summary = RISK_DESCRIPTIONS[risk_level]
    categories_found = {item["category"] for item in indicators}
    sensitive_has_credentials = any(
        re.search(r"\b(?:otp|one[- ]time password|upi\s+pin|password|passcode|cvv|cvc|banking credentials)\b", quote, re.IGNORECASE)
        for item in indicators if item["category"] == "sensitive_information"
        for quote in item["evidence"]
    )

    return {
        "risk_score": score,
        "risk_level": risk_level,
        "indicators": indicators,
        "evidence": [
            {"category": item["category"], "text": quote}
            for item in indicators
            for quote in item["evidence"]
        ],
        "summary": summary,
        "recommendations": _recommendations(categories_found, sensitive_has_credentials),
        "verification_steps": VERIFICATION_STEPS.copy(),
    }