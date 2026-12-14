"""
Unit tests for Phase 3:
- Knowledge base JSON parsing
- ChromaDB vector store indexing & similarity retrieval
- RAG incident advisory generation (with offline synthesis fallback)
"""
import os
import gc
import shutil
import tempfile
import pytest

from src.rag_indexer import load_knowledge_base_documents, build_or_load_vector_db, retrieve_similar_contexts
from src.report_generator import generate_incident_advisory, answer_inspector_query

def test_load_knowledge_base_documents():
    docs = load_knowledge_base_documents()
    assert len(docs) >= 21  # 11 Z24 damage logs + 10 civil standards
    
    # Check document metadata
    has_damage = any(d.metadata.get("type") == "damage_ground_truth" for d in docs)
    standards = [d for d in docs if d.metadata.get("type") == "inspection_standard"]
    
    assert has_damage
    assert len(standards) >= 10
    assert "Numerical Tolerances & Thresholds:" in standards[0].page_content
    assert "Escalation & Responsible Authorities:" in standards[0].page_content

def test_chroma_indexing_and_retrieval():
    temp_chroma = tempfile.mkdtemp()
    try:
        # Build vector store in temp directory
        db = build_or_load_vector_db(persist_directory=temp_chroma)
        assert db is not None
        
        # Test semantic search for pier settlement
        query = "differential pier settlement bearing failure"
        results = retrieve_similar_contexts(query, k=2, persist_directory=temp_chroma)
        
        assert len(results) == 2
        top_text = results[0].page_content.lower()
        # Should match pier settlement or bearing inspection standards
        assert "settlement" in top_text or "pier" in top_text or "bearing" in top_text
        
        # Explicitly release handles for Windows SQLite/Chroma file locks
        del db
        del results
        gc.collect()
    finally:
        # ignore_errors=True handles any remaining Windows background file locks safely
        shutil.rmtree(temp_chroma, ignore_errors=True)

def test_advisory_generation_offline():
    # Test generation explicitly without API keys (verifies offline template synthesis)
    res = generate_incident_advisory(
        segment_id=450,
        anomaly_score=-0.42,
        shap_summary="- ch14_dominant_freq: attribution score +0.48\n- ch15_kurtosis: attribution score +0.26",
        top_channels=[14, 15],
        forecast_warning="Critical threshold breach predicted in 5 steps",
        groq_api_key="",
        gemini_api_key=""
    )
    
    assert "advisory_text" in res
    assert len(res["advisory_text"]) > 100
    assert "Segment #450" in res["advisory_text"]
    assert "IRC-SP-35" in res["advisory_text"] or "Z24" in res["advisory_text"]


def test_chroma_rebuilds_on_stale_hash():
    temp_chroma = tempfile.mkdtemp()
    try:
        with open(os.path.join(temp_chroma, ".kb_hash"), "w", encoding="utf-8") as f:
            f.write("stale_hash_value")

        db = build_or_load_vector_db(persist_directory=temp_chroma)
        assert db is not None
        with open(os.path.join(temp_chroma, ".kb_hash"), "r", encoding="utf-8") as f:
            updated_hash = f.read().strip()
        assert updated_hash != "stale_hash_value"

        del db
        gc.collect()
    finally:
        shutil.rmtree(temp_chroma, ignore_errors=True)


def test_inspector_query_offline_detailed_and_followup():
    q1 = "What inspection protocol applies to 20 mm differential pier settlement?"
    r1 = answer_inspector_query(q1, groq_api_key="", gemini_api_key="")
    assert "IRC-SP-35-SEC4" in r1
    assert "Mandatory Inspection Protocol" in r1
    assert "Escalation & Responsible Authorities" in r1
    assert "consult structural inspection manual for detailed tolerances" not in r1

    # Follow-up referential query should resolve prior context cleanly
    r2 = answer_inspector_query(
        "could you pull that up for me?",
        history=[
            {"sender": "user", "text": q1},
            {"sender": "ai", "text": r1},
        ],
        telemetry_context={"segment_id": 450, "anomaly_score": -0.42, "is_damage": True},
        groq_api_key="",
        gemini_api_key="",
    )
    assert "IRC-SP-35" in r2
    assert "Segment #450" in r2
    assert "Mandatory Corrective Actions" in r2
