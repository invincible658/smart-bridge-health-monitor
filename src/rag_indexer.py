"""
ChromaDB Vector Indexing Module for Smart Bridge Structural Health Monitoring.
Indexes:
1. Z24 SIMCES progressive damage ground-truth benchmark logs (rag/data/damage_ground_truth.json)
2. IRC-SP-35, IRC:83, IRC:112 & FHWA civil bridge inspection standards (rag/data/inspection_standards.json)
Using sentence-transformers all-MiniLM-L6-v2 embeddings.
"""
import os
import json
import hashlib
import shutil
from langchain_community.vectorstores import Chroma
from langchain_community.embeddings import HuggingFaceEmbeddings
from langchain_core.documents import Document

RAG_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "rag")
DATA_DIR = os.path.join(RAG_DIR, "data")
CHROMA_PERSIST_DIR = os.path.join(RAG_DIR, "chroma_db")

EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"
HASH_FILENAME = ".kb_hash"


def get_embedding_function():
    """Returns local HuggingFace sentence transformer embedding function."""
    return HuggingFaceEmbeddings(model_name=EMBEDDING_MODEL_NAME)


def _compute_kb_hash() -> str:
    """Computes a deterministic SHA-256 digest of all source JSON files in rag/data."""
    hasher = hashlib.sha256()
    for fname in ("damage_ground_truth.json", "inspection_standards.json"):
        fpath = os.path.join(DATA_DIR, fname)
        if os.path.exists(fpath):
            hasher.update(fname.encode("utf-8"))
            with open(fpath, "rb") as f:
                hasher.update(f.read())
    return hasher.hexdigest()


def load_knowledge_base_documents() -> list[Document]:
    """
    Parses both damage_ground_truth.json and inspection_standards.json
    into a unified list of LangChain Document objects.
    """
    docs = []

    # 1. Load Z24 Progressive Damage Ground Truth Logs
    damage_file = os.path.join(DATA_DIR, "damage_ground_truth.json")
    if os.path.exists(damage_file):
        with open(damage_file, "r", encoding="utf-8") as f:
            scenarios = json.load(f)
            for item in scenarios:
                content = (
                    f"Structural Damage Scenario: {item['damage_type']} (Scenario ID: {item['scenario_id']})\n"
                    f"Description: {item['description']}\n"
                    f"Affected Components: {item['affected_elements']}\n"
                    f"Modal & Vibration Indicators: {item['modal_indicators']}\n"
                    f"Severity Level: {item['severity']}"
                )
                docs.append(Document(
                    page_content=content,
                    metadata={
                        "source": "Z24_SIMCES",
                        "scenario_id": item["scenario_id"],
                        "type": "damage_ground_truth",
                        "severity_tier": item.get("severity", "Unknown"),
                    }
                ))

    # 2. Load Enriched Civil Engineering Inspection Protocols
    standards_file = os.path.join(DATA_DIR, "inspection_standards.json")
    if os.path.exists(standards_file):
        with open(standards_file, "r", encoding="utf-8") as f:
            standards = json.load(f)
            for item in standards:
                lines = [
                    f"Civil Standard: {item['standard_title']} (Ref: {item['standard_id']})",
                    f"Severity Tier: {item.get('severity_tier', 'Standard')}",
                    f"Trigger Condition: {item['trigger_condition']}",
                ]
                if item.get("tolerances_and_thresholds"):
                    lines.append(f"Numerical Tolerances & Thresholds: {item['tolerances_and_thresholds']}")
                lines.append(f"Mandatory Inspection Protocol:\n{item['inspection_protocol']}")
                lines.append(f"Mandatory Corrective Actions: {item['corrective_actions']}")
                if item.get("escalation_contacts"):
                    lines.append(f"Escalation & Responsible Authorities: {item['escalation_contacts']}")

                docs.append(Document(
                    page_content="\n".join(lines),
                    metadata={
                        "source": item["standard_id"],
                        "type": "inspection_standard",
                        "severity_tier": item.get("severity_tier", "Standard"),
                    }
                ))

    return docs


def build_or_load_vector_db(persist_directory: str = None) -> Chroma:
    """
    Initializes ChromaDB vector store. Automatically rebuilds if source JSON files changed.
    """
    target_dir = persist_directory or CHROMA_PERSIST_DIR
    embeddings = get_embedding_function()
    current_hash = _compute_kb_hash()
    hash_path = os.path.join(target_dir, HASH_FILENAME)

    stored_hash = None
    if os.path.exists(hash_path):
        with open(hash_path, "r", encoding="utf-8") as f:
            stored_hash = f.read().strip()

    # Load existing store only if directory has data AND knowledge base hash matches
    if (
        os.path.exists(target_dir)
        and len(os.listdir(target_dir)) > 0
        and stored_hash == current_hash
    ):
        return Chroma(
            collection_name="bridge_knowledge_base",
            embedding_function=embeddings,
            persist_directory=target_dir,
        )

    # Clear stale index before rebuilding from scratch
    if os.path.exists(target_dir):
        shutil.rmtree(target_dir, ignore_errors=True)

    docs = load_knowledge_base_documents()
    if not docs:
        raise FileNotFoundError(f"Knowledge base JSON files not found in '{DATA_DIR}'.")

    os.makedirs(target_dir, exist_ok=True)
    db = Chroma.from_documents(
        documents=docs,
        embedding=embeddings,
        collection_name="bridge_knowledge_base",
        persist_directory=target_dir,
    )
    with open(hash_path, "w", encoding="utf-8") as f:
        f.write(current_hash)

    return db


def retrieve_similar_contexts(query: str, k: int = 3, persist_directory: str = None) -> list[Document]:
    """
    Queries ChromaDB and retrieves top-k relevant benchmark cases and standards.
    """
    db = build_or_load_vector_db(persist_directory=persist_directory)
    return db.similarity_search(query, k=k)
