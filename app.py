from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from transformers import pipeline
from urllib.parse import urlparse
import re

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------- AI MODEL ----------------
ai_detector = pipeline(
    "text-classification",
    model="roberta-base-openai-detector"
)

# ---------------- CONSTANTS ----------------
PHISHING_KEYWORDS = [
    "verify your account",
    "login immediately",
    "urgent action required",
    "confirm password",
    "account suspended",
    "click below",
    "reset password"
]

SUSPICIOUS_TLDS = [".xyz", ".top", ".tk", ".click"]

BRANDS = {
    "paypal": "paypal.com",
    "google": "google.com",
    "amazon": "amazon.com",
    "microsoft": "microsoft.com"
}

# ---------------- SCHEMA ----------------
class ScanInput(BaseModel):
    text: str
    url: str

# ---------------- API ----------------
@app.post("/scan")
def scan(data: ScanInput):
    text = data.text.lower()[:512]
    url = data.url.lower()
    domain = urlparse(url).hostname or ""

    reasons = []

    # AI-generated text
    ai_res = ai_detector(text)[0]
    ai_prob = ai_res["score"] if ai_res["label"] == "AI" else 1 - ai_res["score"]
    if ai_prob > 0.7:
        reasons.append("AI-generated deceptive content")

    # Keyword intent detection
    keyword_hits = [k for k in PHISHING_KEYWORDS if k in text]
    keyword_score = min(len(keyword_hits) / 3, 1.0)
    if keyword_hits:
        reasons.append("Phishing intent keywords detected")

    # URL analysis
    url_score = 0.0
    if len(url) > 60:
        url_score += 0.3
        reasons.append("Unusually long URL")

    if any(domain.endswith(tld) for tld in SUSPICIOUS_TLDS):
        url_score += 0.4
        reasons.append("Suspicious domain extension")

    if re.search(r"\d+\.\d+\.\d+\.\d+", domain):
        url_score += 0.4
        reasons.append("IP-based URL")

    if url.startswith("file://"):
        url_score += 0.3
        reasons.append("Local file phishing simulation")

    # Brand impersonation
    for brand, legit_domain in BRANDS.items():
        if brand in text and legit_domain not in domain:
            url_score += 0.5
            reasons.append(f"Brand impersonation detected ({brand})")

    # Final score
    risk_score = (
        0.3 * ai_prob +
        0.4 * keyword_score +
        0.3 * min(url_score, 1.0)
    )

    risk_level = (
        "HIGH" if risk_score > 0.7 else
        "MEDIUM" if risk_score > 0.4 else
        "LOW"
    )

    channel = (
        "WEB" if url.startswith("http") or url.startswith("file") else
        "EMAIL" if url.startswith("email") else
        "SMS"
    )

    return {
        "risk_score": round(risk_score, 2),
        "risk_level": risk_level,
        "channel": channel,
        "reasons": reasons
    }
