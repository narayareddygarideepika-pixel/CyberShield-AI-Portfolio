import ipaddress
import re
from difflib import SequenceMatcher
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit


MAX_URL_LENGTH = 2048
LONG_URL_LENGTH = 512

RISK_THRESHOLDS = ((25, "medium"), (50, "high"), (75, "critical"))
SCORING = {
    "insecure_transport": {"score": 7, "severity": "low"},
    "ip_hostname": {"score": 18, "severity": "medium"},
    "lookalike_domain": {"score": 22, "severity": "high"},
    "excessive_subdomains": {"score": 10, "severity": "low"},
    "punycode_domain": {"score": 12, "severity": "medium"},
    "unusual_hostname": {"score": 12, "severity": "medium"},
    "suspicious_hyphenation": {"score": 8, "severity": "low"},
    "url_shortener": {"score": 15, "severity": "medium"},
    "unusual_port": {"score": 14, "severity": "medium"},
    "userinfo": {"score": 18, "severity": "medium"},
    "long_url": {"score": 8, "severity": "low"},
    "suspicious_query": {"score": 12, "severity": "medium"},
    "encoded_components": {"score": 9, "severity": "low"},
    "sensitive_path": {"score": 5, "severity": "low"},
}

RISK_SUMMARIES = {
    "low": "Few structural warning signs were detected. This text-only check does not verify the destination or its owner.",
    "medium": "Some phishing indicators were detected. Verify the destination independently before opening the link or entering information.",
    "high": "Several phishing indicators were detected. Use an independently obtained official address before sharing information.",
    "critical": "Multiple strong phishing indicators were detected. Do not enter credentials or sensitive information unless you independently verify the destination.",
}

VERIFICATION_STEPS = [
    "Check the registered domain carefully, including spelling and subdomains.",
    "Reach the organization through an address you obtained independently.",
    "Do not enter passwords, payment details, or one-time codes through an unverified link.",
    "Avoid shortened links when you cannot confirm their final destination.",
]

SENSITIVE_QUERY_KEYS = {
    "access_token", "api_key", "auth", "authorization", "code", "credential", "key",
    "otp", "password", "secret", "session", "sessionid", "token",
}
SUSPICIOUS_QUERY_KEYS = {
    "callback", "continue", "dest", "destination", "goto", "next", "redirect",
    "redirect_uri", "return", "return_to", "target", "url",
}
SHORTENER_DOMAINS = {
    "bit.ly", "bitly.com", "cutt.ly", "goo.gl", "is.gd", "ow.ly", "rb.gy",
    "shorturl.at", "t.co", "tiny.cc", "tinyurl.com",
}
KNOWN_BRANDS = ("amazon", "apple", "google", "github", "indeed", "linkedin", "microsoft", "paypal")
SENSITIVE_PATH_WORDS = {"account", "billing", "checkout", "login", "pay", "payment", "signin", "verify"}
_EXPLICIT_SCHEME_RE = re.compile(r"^([a-z][a-z0-9+.-]*)://", re.IGNORECASE)
_SCHEME_PREFIX_RE = re.compile(r"^[a-z][a-z0-9+.-]*:", re.IGNORECASE)
_HOST_PORT_RE = re.compile(r"^[a-z0-9.-]+:\d+(?:/|$)", re.IGNORECASE)
_ENCODED_BYTE_RE = re.compile(r"%[0-9a-f]{2}", re.IGNORECASE)
_SAFE_HOST_RE = re.compile(r"^[a-z0-9.-]+$", re.IGNORECASE)


class InvalidURL(ValueError):
    pass


def _parse_url(value: str):
    candidate = value.strip()
    if not candidate:
        raise InvalidURL("Enter a URL to analyze")
    if len(candidate) > MAX_URL_LENGTH:
        raise InvalidURL(f"URL must be {MAX_URL_LENGTH} characters or fewer")
    if any(character.isspace() or ord(character) < 32 for character in candidate):
        raise InvalidURL("Enter a valid URL without spaces or control characters")

    explicit_scheme = _EXPLICIT_SCHEME_RE.match(candidate)
    if explicit_scheme:
        scheme = explicit_scheme.group(1).lower()
        if scheme not in {"http", "https"}:
            raise InvalidURL("Only HTTP and HTTPS URLs can be analyzed")
        normalized = candidate
    elif candidate.startswith("//"):
        normalized = f"https:{candidate}"
    elif _SCHEME_PREFIX_RE.match(candidate) and not _HOST_PORT_RE.match(candidate):
        raise InvalidURL("Only HTTP and HTTPS URLs can be analyzed")
    else:
        normalized = f"https://{candidate}"

    try:
        parsed = urlsplit(normalized)
        hostname = parsed.hostname
        port = parsed.port
    except ValueError as error:
        raise InvalidURL("Enter a valid HTTP or HTTPS URL") from error

    if parsed.scheme.lower() not in {"http", "https"} or not hostname:
        raise InvalidURL("Enter a valid HTTP or HTTPS URL with a hostname")

    try:
        ascii_hostname = hostname.encode("idna").decode("ascii").lower()
    except UnicodeError as error:
        raise InvalidURL("The hostname could not be parsed") from error

    if not _SAFE_HOST_RE.fullmatch(ascii_hostname) and not _is_ipv6(ascii_hostname):
        raise InvalidURL("The hostname contains unsupported characters")

    return candidate, parsed, hostname, ascii_hostname, port


def _is_ipv6(hostname: str) -> bool:
    try:
        return isinstance(ipaddress.ip_address(hostname), ipaddress.IPv6Address)
    except ValueError:
        return False


def validate_url(value: str) -> str:
    candidate, _, _, _, _ = _parse_url(value)
    return candidate


def _safe_netloc(parsed, hostname: str, port: int | None) -> str:
    safe_host = f"[{hostname}]" if ":" in hostname else hostname
    if port is not None:
        safe_host = f"{safe_host}:{port}"
    return safe_host


def _redact_query(query: str) -> tuple[str, list[str], list[str]]:
    query_parameters = parse_qsl(query, keep_blank_values=True, max_num_fields=100)
    sanitized_parameters = []
    sensitive_keys = []
    suspicious_keys = []
    for key, value in query_parameters:
        normalized_key = key.casefold()
        if normalized_key in SENSITIVE_QUERY_KEYS:
            sensitive_keys.append(normalized_key)
            sanitized_parameters.append((key, "[redacted]"))
        else:
            sanitized_parameters.append((key, value))
        if normalized_key in SUSPICIOUS_QUERY_KEYS:
            suspicious_keys.append(normalized_key)
    return urlencode(sanitized_parameters, doseq=True), sensitive_keys, suspicious_keys


def sanitize_url(value: str) -> str:
    _, parsed, hostname, _, port = _parse_url(value)
    safe_query, _, _ = _redact_query(parsed.query)
    sanitized = urlunsplit((parsed.scheme.lower(), _safe_netloc(parsed, hostname, port), parsed.path or "/", safe_query, ""))
    if len(sanitized) > MAX_URL_LENGTH:
        raise InvalidURL(f"URL must be {MAX_URL_LENGTH} characters or fewer after normalization")
    return sanitized


def _indicator(category: str, title: str, evidence: list[str], explanation: str) -> dict:
    config = SCORING[category]
    return {
        "category": category,
        "title": title,
        "severity": config["severity"],
        "score_contribution": config["score"],
        "explanation": explanation,
        "evidence": list(dict.fromkeys(evidence)),
    }


def _lookalike_brand(hostname: str) -> str | None:
    labels = hostname.split(".")
    if len(labels) < 2:
        return None
    registered_label = labels[-2]
    for brand in KNOWN_BRANDS:
        ratio = SequenceMatcher(None, registered_label, brand).ratio()
        if registered_label != brand and len(registered_label) >= 5 and ratio >= 0.76:
            return brand
        if brand in labels[:-2] and registered_label != brand:
            return brand
    return None


def analyze_url(value: str) -> dict:
    original, parsed, hostname, ascii_hostname, port = _parse_url(value)
    safe_query, sensitive_query_keys, suspicious_query_keys = _redact_query(parsed.query)
    sanitized_url = urlunsplit(
        (parsed.scheme.lower(), _safe_netloc(parsed, hostname, port), parsed.path or "/", safe_query, "")
    )
    if len(sanitized_url) > MAX_URL_LENGTH:
        raise InvalidURL(f"URL must be {MAX_URL_LENGTH} characters or fewer after normalization")

    evidence_url = sanitized_url
    indicators = []
    host_labels = ascii_hostname.split(".")
    path_segments = [segment.casefold() for segment in parsed.path.split("/") if segment]
    query_count = len(parse_qsl(parsed.query, keep_blank_values=True, max_num_fields=100))
    path_words = set(re.findall(r"[a-z0-9]+", parsed.path.casefold()))

    if parsed.scheme.lower() == "http":
        indicators.append(_indicator(
            "insecure_transport", "Unencrypted HTTP connection", [evidence_url],
            "This URL uses HTTP, which does not encrypt the connection. This alone does not establish that the destination is malicious.",
        ))

    try:
        ipaddress.ip_address(hostname)
        is_ip = True
    except ValueError:
        is_ip = False
    if is_ip:
        indicators.append(_indicator(
            "ip_hostname", "Numeric IP address hostname", [evidence_url],
            "The destination is addressed by a numeric IP rather than a domain name. Verify the destination independently.",
        ))

    if _lookalike_brand(ascii_hostname):
        brand = _lookalike_brand(ascii_hostname)
        indicators.append(_indicator(
            "lookalike_domain", "Possible lookalike domain", [evidence_url],
            f"A hostname label resembles the known brand name {brand}, but this text-only check cannot verify ownership.",
        ))

    subdomain_count = max(len(host_labels) - 2, 0)
    if subdomain_count >= 3:
        indicators.append(_indicator(
            "excessive_subdomains", "Several nested subdomains", [evidence_url],
            "The hostname contains several nested subdomains. Check which domain is actually registered.",
        ))

    if any(label.startswith("xn--") for label in host_labels):
        indicators.append(_indicator(
            "punycode_domain", "Internationalized hostname", [evidence_url],
            "The hostname includes a punycode label. Inspect the displayed domain carefully for lookalike characters.",
        ))

    if not _SAFE_HOST_RE.fullmatch(ascii_hostname) and not _is_ipv6(ascii_hostname):
        indicators.append(_indicator(
            "unusual_hostname", "Unusual hostname characters", [evidence_url],
            "The hostname contains characters outside the usual domain format. Verify it before proceeding.",
        ))

    suspicious_hyphen_labels = [label for label in host_labels if label.count("-") >= 3 or label.startswith("-") or label.endswith("-")]
    if suspicious_hyphen_labels:
        indicators.append(_indicator(
            "suspicious_hyphenation", "Unusual hostname hyphenation", [evidence_url],
            "A hostname label has unusually heavy or misplaced hyphenation. A hyphen alone is not a phishing verdict.",
        ))

    if ascii_hostname in SHORTENER_DOMAINS:
        indicators.append(_indicator(
            "url_shortener", "Shortened destination", [evidence_url],
            "This is a URL-shortening domain, so the final destination is not visible from the link alone.",
        ))

    if port is not None and port not in {80, 443}:
        indicators.append(_indicator(
            "unusual_port", "Nonstandard web port", [evidence_url],
            f"The URL specifies port {port} rather than the usual HTTP or HTTPS port. Confirm this is expected.",
        ))

    has_userinfo = parsed.username is not None or parsed.password is not None or "@" in parsed.netloc
    if has_userinfo:
        indicators.append(_indicator(
            "userinfo", "User information in URL authority", [evidence_url],
            "Text before an @ symbol can obscure which host the browser will contact. The user information has been removed from the saved URL.",
        ))

    if len(original) > LONG_URL_LENGTH:
        indicators.append(_indicator(
            "long_url", "Unusually long URL", [evidence_url],
            "The URL is unusually long. Long URLs can make the real destination or parameters harder to inspect.",
        ))

    if suspicious_query_keys or sensitive_query_keys:
        keys = list(dict.fromkeys(suspicious_query_keys + sensitive_query_keys))
        indicators.append(_indicator(
            "suspicious_query", "Redirect or sensitive query parameters", [f"Parameter names: {', '.join(keys)}"],
            "The query includes redirect-like or credential-related parameter names. Sensitive parameter values are redacted and were not verified.",
        ))

    encoded_components = _ENCODED_BYTE_RE.findall(original)
    if len(encoded_components) >= 3 or re.search(r"%25(?:2e|2f|40)", original, re.IGNORECASE):
        indicators.append(_indicator(
            "encoded_components", "Encoded or obfuscated components", [evidence_url],
            "Several URL components use percent encoding, which can make the destination less readable. Encoding alone does not prove malicious intent.",
        ))

    if path_words.intersection(SENSITIVE_PATH_WORDS):
        path_evidence = "/" + "/".join(path_segments)
        indicators.append(_indicator(
            "sensitive_path", "Login, verification, or payment path", [path_evidence],
            "The path includes a login, verification, account, or payment term. Many legitimate sites use these paths; verify the hostname independently.",
        ))

    score = min(sum(item["score_contribution"] for item in indicators), 100)
    risk_level = "low"
    for threshold, level in RISK_THRESHOLDS:
        if score >= threshold:
            risk_level = level

    categories = {item["category"] for item in indicators}
    recommendations = [
        "Navigate to the organization by typing an address you obtained independently.",
        "Do not enter credentials or payment information unless you verify the domain.",
    ]
    if "url_shortener" in categories:
        recommendations.insert(0, "Confirm the final destination through a trusted source before opening this shortened link.")
    if "userinfo" in categories or "lookalike_domain" in categories or "punycode_domain" in categories:
        recommendations.append("Compare the registered domain spelling with the organization's official domain.")
    if "suspicious_query" in categories:
        recommendations.append("Avoid sharing URLs that contain active tokens, codes, or session values.")
    if "unusual_port" in categories or "ip_hostname" in categories:
        recommendations.append("Ask the organization for its official HTTPS domain instead of relying on this address.")
    recommendations = list(dict.fromkeys(recommendations))

    return {
        "url": sanitized_url,
        "risk_score": score,
        "risk_level": risk_level,
        "indicators": indicators,
        "evidence": [
            {"category": item["category"], "text": evidence}
            for item in indicators
            for evidence in item["evidence"]
        ],
        "summary": RISK_SUMMARIES[risk_level],
        "recommendations": recommendations,
        "verification_steps": VERIFICATION_STEPS.copy(),
        "url_structure": {
            "scheme": parsed.scheme.lower(),
            "hostname": ascii_hostname,
            "port": port,
            "subdomain_count": subdomain_count,
            "path": parsed.path or "/",
            "query_parameter_count": query_count,
            "userinfo_removed": has_userinfo,
            "query_values_redacted": bool(sensitive_query_keys),
        },
    }