"""
RAG-Powered Civil Engineering Incident Report Generator.
Synthesizes:
1. Instantaneous Anomaly Detection metrics (Isolation Forest score)
2. SHAP diagnostic attribution (channels & frequencies)
3. ARIMA degradation forecast projection
4. Retrieved historical damage benchmarks & IRC-SP-35 / IRC:83 / IRC:112 / FHWA safety standards
To generate actionable, detailed advisories and interactive engineer answers.
"""
import os
import re
import logging
from dotenv import load_dotenv
from src.rag_indexer import retrieve_similar_contexts

load_dotenv()

logger = logging.getLogger(__name__)

GROQ_FALLBACK_MODELS = (
    "openai/gpt-oss-120b",
    "openai/gpt-oss-20b",
    "qwen/qwen3.8-27b",
)


def _invoke_llm(
    prompt: str,
    groq_api_key: str = None,
    gemini_api_key: str = None,
    temperature: float = 0.2,
) -> str | None:
    """Invokes Groq (trying configured/available models) then Gemini, logging any failures."""
    key_groq = os.getenv("GROQ_API_KEY") if groq_api_key is None else groq_api_key
    key_gemini = os.getenv("GEMINI_API_KEY") if gemini_api_key is None else gemini_api_key

    if key_groq:
        preferred = os.getenv("GROQ_MODEL")
        models = ([preferred] if preferred else []) + [
            m for m in GROQ_FALLBACK_MODELS if m != preferred
        ]
        try:
            from langchain_groq import ChatGroq
            for model_name in models:
                try:
                    llm = ChatGroq(
                        temperature=temperature,
                        groq_api_key=key_groq,
                        model_name=model_name,
                    )
                    return llm.invoke(prompt).content
                except Exception as exc:
                    logger.warning("Groq model '%s' failed: %s", model_name, exc)
        except Exception as exc:
            logger.warning("Failed to initialize ChatGroq: %s", exc)

    if key_gemini:
        try:
            from langchain_google_genai import ChatGoogleGenerativeAI
            llm = ChatGoogleGenerativeAI(
                temperature=temperature,
                google_api_key=key_gemini,
                model="gemini-1.5-flash",
            )
            return llm.invoke(prompt).content
        except Exception as exc:
            logger.warning("Gemini inference failed: %s", exc)

    return None


def _build_retrieval_query(
    query: str,
    history: list[dict] | None = None,
    telemetry_context: dict | None = None,
) -> str:
    """Augments short or referential follow-up queries with prior chat and telemetry context."""
    parts = [query.strip()]
    q_lower = query.lower()

    is_followup = len(query.split()) <= 8 or bool(
        re.search(r"\b(that|this|it|them|pull|more|detail|protocol|manual|escalat|call|who|next)\b", q_lower)
    )

    if is_followup and history:
        recent_snippets = []
        for msg in history[-4:]:
            text = (msg.get("text") or "").strip()
            if text and not text.startswith("AI Inspector online."):
                recent_snippets.append(text[:260])
        if recent_snippets:
            parts.append("Prior context: " + " | ".join(recent_snippets))

    if telemetry_context and (is_followup or any(k in q_lower for k in ("current", "segment", "bridge", "status", "alert", "now"))):
        seg_id = telemetry_context.get("segment_id")
        is_damage = telemetry_context.get("is_damage")
        bench = telemetry_context.get("matched_benchmark")
        shap = telemetry_context.get("shap_summary")
        ctx_bits = []
        if seg_id is not None:
            ctx_bits.append(f"Segment #{seg_id} ({'Damage / Pier Settlement' if is_damage else 'Baseline'})")
        if bench:
            ctx_bits.append(bench)
        if shap:
            ctx_bits.append(shap[:180])
        if ctx_bits:
            parts.append("Active bridge telemetry: " + "; ".join(ctx_bits))

    return "\n".join(parts)


def _format_offline_chat_response(
    retrieved_docs: list,
    telemetry_context: dict | None = None,
) -> str:
    """Synthesizes full structured protocol & escalation details from ChromaDB when offline."""
    standards = [d for d in retrieved_docs if d.metadata.get("type") == "inspection_standard"]
    scenarios = [d for d in retrieved_docs if d.metadata.get("type") == "damage_ground_truth"]

    sections = []

    if telemetry_context and telemetry_context.get("segment_id") is not None:
        seg_id = telemetry_context.get("segment_id")
        state = "CRITICAL / DAMAGE STATE" if telemetry_context.get("is_damage") else "BASELINE / HEALTHY"
        score = telemetry_context.get("anomaly_score")
        score_str = f" | IF Score: {score:.3f}" if isinstance(score, (int, float)) else ""
        sections.append(f"ACTIVE TELEMETRY CONTEXT: Segment #{seg_id} ({state}{score_str})")

    if standards:
        sections.append("APPLICABLE INSPECTION PROTOCOLS & TOLERANCES:")
        for doc in standards[:2]:
            sections.append(doc.page_content.strip())
    elif scenarios:
        sections.append("MATCHED STRUCTURAL BENCHMARK:")
        sections.append(scenarios[0].page_content.strip())

    if standards and scenarios:
        sections.append("CORRELATED Z24 BENCHMARK SCENARIO:\n" + scenarios[0].page_content.strip())

    return "\n\n".join(sections)


def generate_incident_advisory(
    segment_id: int,
    anomaly_score: float,
    shap_summary: str,
    top_channels: list,
    forecast_warning: str = None,
    groq_api_key: str = None,
    gemini_api_key: str = None,
) -> dict:
    """
    Generates a structured inspection advisory for detected structural deviations.
    """
    channels_str = ", ".join([f"Channel {c}" for c in top_channels]) if top_channels else "Multiple deck channels"

    query = (
        f"Structural anomaly detected on {channels_str}. "
        f"Contributing signals: {shap_summary}. "
        f"Forecast projection: {forecast_warning or 'Stiffness decline'}."
    )

    retrieved_docs = retrieve_similar_contexts(query, k=3)
    context_text = "\n---\n".join([doc.page_content for doc in retrieved_docs])

    matched_scenario = "Historical Benchmark Failure Scenario"
    matched_standard = None
    for doc in retrieved_docs:
        if doc.metadata.get("type") == "damage_ground_truth" and matched_scenario == "Historical Benchmark Failure Scenario":
            matched_scenario = doc.page_content.split("\n")[0]
        elif doc.metadata.get("type") == "inspection_standard" and matched_standard is None:
            matched_standard = doc.page_content

    prompt = f"""You are a Lead Structural Health Informatics Engineer advising a highway maintenance team.
A sensor anomaly alert has been triggered on the bridge monitoring network.

TELEMETRY & MODEL DIAGNOSTICS:
- Segment ID: #{segment_id}
- Anomaly Decision Risk Score: {anomaly_score:.3f} (Safety Baseline Threshold: 0.00)
- Primary Affected Channels: {channels_str}
- Forecast Projection: {forecast_warning or 'No critical threshold breach predicted in next 14 steps.'}
- Top Contributing Signals (SHAP Attribution):
{shap_summary}

HISTORICAL BENCHMARKS & CIVIL MAINTENANCE STANDARDS RETRIEVED:
{context_text}

TASK:
Write a concise, actionable 3-paragraph engineering incident advisory:
Paragraph 1: Executive Summary — State what was detected, severity tier, and the primary sensor channels involved.
Paragraph 2: Physical Interpretation — Relate the frequency shifts/kurtosis to physical damage and numerical tolerances from the retrieved benchmark/manual.
Paragraph 3: Action Plan & Escalation — Prescribe specific inspection checks, traffic/load restrictions, and who must be notified (e.g., Site/Executive Road Maintenance Engineer for Tier 1/2, or immediate Traffic Police bridge closure + DDMA/Emergency Services 112 for Tier 3 critical breaches)."""

    advisory_text = _invoke_llm(
        prompt,
        groq_api_key=groq_api_key,
        gemini_api_key=gemini_api_key,
        temperature=0.2,
    )

    if not advisory_text:
        escalation_note = (
            "In accordance with IRC-SP-35 / FHWA maintenance guidelines, schedule an urgent visual bearing and alignment inspection "
            "within 24 hours. Notify the Jurisdictional Road/Bridge Maintenance Engineer (PWD/NHAI); if frequency breaches < 3.50 Hz "
            "or settlement exceeds 40-80 mm, initiate Traffic Police bridge closure and alert Emergency Services (112) on standby."
        )
        if matched_standard:
            esc_lines = [l for l in matched_standard.splitlines() if l.startswith("Escalation & Responsible Authorities:")]
            if esc_lines:
                escalation_note = esc_lines[0]
        advisory_text = (
            f"Anomalous vibration telemetry flagged at Segment #{segment_id} with an anomaly risk score of {anomaly_score:.3f}. "
            f"Primary deviation isolated on {channels_str} driven by {shap_summary.replace(chr(10), '; ')}.\n\n"
            f"Comparison with historical Z24 benchmark logs correlates this behavior with {matched_scenario}. "
            f"The modal frequency and strain variations indicate localized stiffness reduction across intermediate structural elements.\n\n"
            f"{escalation_note}"
        )

    return {
        "segment_id": segment_id,
        "anomaly_score": float(anomaly_score),
        "matched_benchmark": matched_scenario,
        "retrieved_context": [doc.page_content for doc in retrieved_docs],
        "advisory_text": advisory_text,
    }


def answer_inspector_query(
    query: str,
    history: list[dict] | None = None,
    telemetry_context: dict | None = None,
    groq_api_key: str = None,
    gemini_api_key: str = None,
) -> str:
    """
    Answers natural language questions asked by engineers via the frontend chat console,
    using conversation history, active segment telemetry, and ChromaDB manuals.
    """
    retrieval_query = _build_retrieval_query(query, history=history, telemetry_context=telemetry_context)
    retrieved = retrieve_similar_contexts(retrieval_query, k=3)
    context_text = "\n---\n".join([d.page_content for d in retrieved])

    history_block = ""
    if history:
        formatted_turns = []
        for m in history[-6:]:
            role = "Engineer" if m.get("sender") == "user" else "Inspector AI"
            formatted_turns.append(f"{role}: {(m.get('text') or '').strip()}")
        history_block = "\nRECENT CONVERSATION:\n" + "\n".join(formatted_turns)

    telemetry_block = ""
    if telemetry_context:
        telemetry_block = (
            "\nACTIVE BRIDGE TELEMETRY:\n"
            f"- Segment ID: #{telemetry_context.get('segment_id')}\n"
            f"- Condition: {'Damage / Pier Settlement' if telemetry_context.get('is_damage') else 'Normal Baseline'}\n"
            f"- IF Decision Score: {telemetry_context.get('anomaly_score')}\n"
            f"- Top Channels: {telemetry_context.get('top_channels')}\n"
            f"- SHAP Diagnostics: {telemetry_context.get('shap_summary') or 'N/A'}\n"
        )

    prompt = f"""You are a Lead Structural Health Monitoring & Bridge Inspection AI assisting a civil engineer.
Provide a clear, detailed, directly actionable answer grounded in the retrieved civil inspection manuals and Z24 benchmark logs below.

RULES:
1. Quote the exact standard reference IDs (e.g., IRC-SP-35-SEC4, IRC:83, FHWA-BIM-CH10, IRC:112), numerical tolerances, step-by-step field inspection checks, and mandatory corrective actions directly from the context.
2. Never say "consult the manual for details" — supply the complete protocol from the context right here.
3. Explicitly include Severity-Tiered Escalation guidance when relevant:
   - Tier 1/2 (Minor/Moderate): Notify the Site/Divisional Road & Bridge Maintenance Engineer (NHAI/PWD); public emergency services are not required.
   - Tier 3 (Critical, e.g., <3.50 Hz, >=80 mm settlement, tendon rupture, hinge failure, landslide): Immediate bridge closure, notify Executive Engineer / Project Director, dispatch Traffic Police for barricading, and alert Emergency Services / DDMA (112) for public safety.
4. Use recent conversation history if the engineer asks a follow-up like "pull that up" or "more details".
5. Format output as clean plain text for a monospace console using UPPERCASE HEADINGS, numbered steps (1., 2.), and simple bullet dashes (-). Do NOT use Markdown tables (|---|), hashtags (#), bold asterisks (**), or emojis. Keep answers thorough yet concise.
{telemetry_block}{history_block}
RETRIEVED KNOWLEDGE BASE:
{context_text}

ENGINEER QUESTION: {query}"""

    llm_reply = _invoke_llm(
        prompt,
        groq_api_key=groq_api_key,
        gemini_api_key=gemini_api_key,
        temperature=0.25,
    )
    if llm_reply:
        return llm_reply

    return _format_offline_chat_response(retrieved, telemetry_context=telemetry_context)
