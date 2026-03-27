from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt
import hashlib
import json
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'red-mantis-secure-secret-key-2024')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Create the main app
app = FastAPI(title="Red Mantis - SRE AI Platform")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

security = HTTPBearer()

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ==================== ENUMS ====================

class UserRole(str, Enum):
    PLATFORM_ENGINEER = "platform_engineer"
    INCIDENT_COMMANDER = "incident_commander"
    RISK_REVIEWER = "risk_reviewer"
    EXECUTIVE = "executive"

class IncidentSeverity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"

class IncidentStatus(str, Enum):
    OPEN = "open"
    INVESTIGATING = "investigating"
    MITIGATING = "mitigating"
    RESOLVED = "resolved"
    CLOSED = "closed"

class CriticalityTier(str, Enum):
    TIER_0 = "tier_0"
    TIER_1 = "tier_1"
    TIER_2 = "tier_2"

class ActionType(str, Enum):
    ROLLBACK = "rollback"
    FEATURE_FLAG_TOGGLE = "feature_flag_toggle"
    RESTART_SERVICE = "restart_service"
    SCALE_REPLICAS = "scale_replicas"

class PolicyDecision(str, Enum):
    ALLOWED = "allowed"
    BLOCKED = "blocked"
    REQUIRES_APPROVAL = "requires_approval"
    REQUIRES_ELEVATED_APPROVAL = "requires_elevated_approval"

class ActionStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    RUNNING = "running"
    SUCCEEDED = "succeeded"
    PARTIALLY_SUCCEEDED = "partially_succeeded"
    FAILED = "failed"
    BLOCKED = "blocked"

class VerificationStatus(str, Enum):
    SUCCESS = "success"
    PARTIAL = "partial"
    FAILED = "failed"

# ==================== PYDANTIC MODELS ====================

# Auth Models
class UserCreate(BaseModel):
    email: str
    password: str
    name: str
    role: UserRole = UserRole.PLATFORM_ENGINEER

class UserLogin(BaseModel):
    email: str
    password: str

class UserResponse(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    email: str
    name: str
    role: UserRole
    created_at: str

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserResponse

# Service Models
class Service(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    service_type: str
    criticality_tier: CriticalityTier
    owner_group: str
    business_capability: str
    data_classification: str
    third_party_dependency_flag: bool = False
    environment: str = "production"

class ServiceDependency(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    from_service_id: str
    to_service_id: str
    dependency_type: str
    criticality_weight: float = 1.0

# Incident Models
class IncidentSignal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    incident_id: str
    signal_type: str
    source_type: str
    source_ref: str
    metric_name: Optional[str] = None
    metric_value: Optional[float] = None
    log_signature: Optional[str] = None
    severity: IncidentSeverity
    observed_at: str
    normalized_payload_json: Dict[str, Any] = {}

class ChangeEvent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    service_id: str
    change_type: str
    version: str
    actor: str
    timestamp: str
    ticket_ref: Optional[str] = None
    metadata_json: Dict[str, Any] = {}

class Hypothesis(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    incident_id: str
    cause_title: str
    cause_description: str
    confidence: float
    rank_order: int
    evidence_json: Dict[str, Any] = {}
    recommended_action_type: Optional[ActionType] = None
    recommended_action_reason: Optional[str] = None

class Incident(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    title: str
    service_id: str
    business_capability: str
    severity: IncidentSeverity
    operational_risk_rating: str = "medium"
    customer_impact_level: str = "moderate"
    status: IncidentStatus = IncidentStatus.OPEN
    started_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    resolved_at: Optional[str] = None
    detected_by: str = "system"
    incident_commander: Optional[str] = None
    summary: str
    blast_radius_score: float = 0.0
    primary_hypothesis_id: Optional[str] = None
    change_ticket_id: Optional[str] = None
    evidence_pack_status: str = "pending"

class IncidentCreate(BaseModel):
    title: str
    service_id: str
    severity: IncidentSeverity
    summary: str

# Action Models
class ActionProposal(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    incident_id: str
    hypothesis_id: Optional[str] = None
    action_type: ActionType
    target_ref: str
    risk_level: str = "medium"
    policy_decision: Optional[PolicyDecision] = None
    policy_reason: Optional[str] = None
    approval_required: bool = True
    approver_role_required: Optional[UserRole] = None
    proposed_by: str
    status: ActionStatus = ActionStatus.PENDING
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class ActionProposalCreate(BaseModel):
    incident_id: str
    hypothesis_id: Optional[str] = None
    action_type: ActionType
    target_ref: str

class ActionExecution(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    proposal_id: str
    adapter_id: str
    execution_status: ActionStatus
    executed_by: str
    executed_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    result_json: Dict[str, Any] = {}
    reversible_flag: bool = True

class VerificationResult(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    action_execution_id: str
    incident_id: str
    verification_status: VerificationStatus
    before_metrics_json: Dict[str, Any] = {}
    after_metrics_json: Dict[str, Any] = {}
    summary: str
    confidence: float
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

# Audit and AI Models
class AuditEvent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    event_type: str
    actor_type: str
    actor_id: str
    related_incident_id: Optional[str] = None
    related_action_id: Optional[str] = None
    related_model_invocation_id: Optional[str] = None
    timestamp: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())
    details_json: Dict[str, Any] = {}

class ModelInvocation(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    model_name: str
    model_version: str
    prompt_template_version: str
    prompt_hash: str
    retrieval_context_ids: List[str] = []
    structured_input_json: Dict[str, Any] = {}
    structured_output_json: Dict[str, Any] = {}
    output_schema_version: str = "1.0"
    guardrail_status: str = "passed"
    response_time_ms: int
    created_at: str = Field(default_factory=lambda: datetime.now(timezone.utc).isoformat())

class IncidentMemory(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    incident_id: str
    summary: str
    tags: List[str] = []
    linked_root_cause: Optional[str] = None
    linked_action: Optional[str] = None
    similarity_features_json: Dict[str, Any] = {}
    embedding_vector: Optional[List[float]] = None

# Copilot Models
class CopilotMessage(BaseModel):
    incident_id: str
    message: str

class CopilotResponse(BaseModel):
    response: str
    evidence_refs: List[str] = []
    confidence: float
    suggested_actions: List[Dict[str, Any]] = []

# Metric and Log Event Models
class MetricEvent(BaseModel):
    service_id: str
    metric_name: str
    metric_value: float
    timestamp: Optional[str] = None
    metadata: Dict[str, Any] = {}

class LogEvent(BaseModel):
    service_id: str
    log_level: str
    message: str
    log_signature: Optional[str] = None
    timestamp: Optional[str] = None
    metadata: Dict[str, Any] = {}

class ChangeEventCreate(BaseModel):
    service_id: str
    change_type: str
    version: str
    actor: str
    ticket_ref: Optional[str] = None
    metadata: Dict[str, Any] = {}

class TopologyImport(BaseModel):
    services: List[Service]
    dependencies: List[ServiceDependency]

# ==================== AUTH HELPERS ====================

def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user_id = payload.get("sub")
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

def require_roles(allowed_roles: List[UserRole]):
    async def role_checker(user: dict = Depends(get_current_user)):
        if user["role"] not in [r.value for r in allowed_roles]:
            raise HTTPException(status_code=403, detail="Insufficient permissions")
        return user
    return role_checker

# ==================== AUDIT HELPER ====================

async def create_audit_event(event_type: str, actor_id: str, actor_type: str = "user", **kwargs):
    audit = AuditEvent(
        event_type=event_type,
        actor_type=actor_type,
        actor_id=actor_id,
        **kwargs
    )
    await db.audit_events.insert_one(audit.model_dump())
    return audit

# ==================== DETECTION ENGINE ====================

async def detect_incident_from_metric(service_id: str, metric_name: str, metric_value: float):
    """Detection engine: Evaluates thresholds and creates incidents"""
    service = await db.services.find_one({"id": service_id}, {"_id": 0})
    if not service:
        return None
    
    # Threshold rules
    thresholds = {
        "error_rate": {"critical": 10.0, "high": 5.0, "medium": 2.0},
        "latency_p95": {"critical": 2000, "high": 1000, "medium": 500},
        "cpu_utilization": {"critical": 95, "high": 85, "medium": 70},
        "memory_utilization": {"critical": 95, "high": 85, "medium": 70},
        "connection_pool_saturation": {"critical": 95, "high": 80, "medium": 60}
    }
    
    severity = None
    if metric_name in thresholds:
        rules = thresholds[metric_name]
        if metric_value >= rules["critical"]:
            severity = IncidentSeverity.CRITICAL
        elif metric_value >= rules["high"]:
            severity = IncidentSeverity.HIGH
        elif metric_value >= rules["medium"]:
            severity = IncidentSeverity.MEDIUM
    
    if severity:
        # Check for deduplication
        existing = await db.incidents.find_one({
            "service_id": service_id,
            "status": {"$in": ["open", "investigating", "mitigating"]},
            "title": {"$regex": metric_name, "$options": "i"}
        }, {"_id": 0})
        
        if existing:
            return existing
        
        incident = Incident(
            title=f"{metric_name.replace('_', ' ').title()} Breach on {service['name']}",
            service_id=service_id,
            business_capability=service.get("business_capability", "core_banking"),
            severity=severity,
            summary=f"Detected {metric_name} = {metric_value} exceeding threshold",
            detected_by="detection_engine"
        )
        await db.incidents.insert_one(incident.model_dump())
        
        # Create signal
        signal = IncidentSignal(
            incident_id=incident.id,
            signal_type="metric_breach",
            source_type="metrics",
            source_ref=f"metric:{metric_name}",
            metric_name=metric_name,
            metric_value=metric_value,
            severity=severity,
            observed_at=datetime.now(timezone.utc).isoformat()
        )
        await db.incident_signals.insert_one(signal.model_dump())
        
        return incident.model_dump()
    
    return None

# ==================== CORRELATION ENGINE ====================

async def correlate_incident(incident_id: str):
    """Correlation engine: Retrieves changes, dependencies, and calculates blast radius"""
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        return None
    
    service_id = incident["service_id"]
    
    # Get recent changes
    one_hour_ago = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    recent_changes = await db.change_events.find({
        "service_id": service_id,
        "timestamp": {"$gte": one_hour_ago}
    }, {"_id": 0}).to_list(50)
    
    # Get service dependencies (both upstream and downstream)
    downstream_deps = await db.service_dependencies.find({
        "from_service_id": service_id
    }, {"_id": 0}).to_list(100)
    
    upstream_deps = await db.service_dependencies.find({
        "to_service_id": service_id
    }, {"_id": 0}).to_list(100)
    
    # Calculate blast radius
    impacted_services = set()
    for dep in downstream_deps:
        impacted_services.add(dep["to_service_id"])
    
    # Recursive blast radius (1 level)
    for svc_id in list(impacted_services):
        further_deps = await db.service_dependencies.find({
            "from_service_id": svc_id
        }, {"_id": 0}).to_list(50)
        for fd in further_deps:
            impacted_services.add(fd["to_service_id"])
    
    blast_radius_score = len(impacted_services) * 10.0
    
    # Get similar historical incidents
    similar_incidents = await db.incidents.find({
        "service_id": service_id,
        "status": "closed",
        "id": {"$ne": incident_id}
    }, {"_id": 0}).sort("started_at", -1).to_list(5)
    
    correlation_result = {
        "incident_id": incident_id,
        "recent_changes": recent_changes,
        "upstream_dependencies": upstream_deps,
        "downstream_dependencies": downstream_deps,
        "impacted_services": list(impacted_services),
        "blast_radius_score": blast_radius_score,
        "similar_incidents": similar_incidents
    }
    
    # Update incident with blast radius
    await db.incidents.update_one(
        {"id": incident_id},
        {"$set": {"blast_radius_score": blast_radius_score}}
    )
    
    return correlation_result

# ==================== RCA ENGINE ====================

async def generate_rca_hypotheses(incident_id: str):
    """RCA engine: Generates ranked hypotheses using weighted deterministic scoring"""
    correlation = await correlate_incident(incident_id)
    if not correlation:
        return []
    
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    hypotheses = []
    
    # Weight factors
    weights = {
        "change_proximity": 0.35,
        "topology_distance": 0.20,
        "anomaly_severity": 0.15,
        "dependency_criticality": 0.15,
        "historical_similarity": 0.15
    }
    
    # Hypothesis 1: Recent deployment change
    if correlation["recent_changes"]:
        change = correlation["recent_changes"][0]
        score = weights["change_proximity"] * 100
        if change.get("change_type") == "deployment":
            score += 20
        
        h = Hypothesis(
            incident_id=incident_id,
            cause_title="Recent Deployment Change",
            cause_description=f"A {change.get('change_type', 'configuration')} change was deployed to the service at {change.get('timestamp', 'recently')}. This correlates strongly with the incident start time.",
            confidence=min(score / 100, 0.95),
            rank_order=1,
            evidence_json={"change_event": change},
            recommended_action_type=ActionType.ROLLBACK,
            recommended_action_reason="Rollback to previous stable version to restore service health"
        )
        hypotheses.append(h)
    
    # Hypothesis 2: Dependency pressure
    if correlation["upstream_dependencies"]:
        score = weights["topology_distance"] * 80 + weights["dependency_criticality"] * 70
        upstream_svc = correlation["upstream_dependencies"][0]
        
        h = Hypothesis(
            incident_id=incident_id,
            cause_title="Upstream Dependency Pressure",
            cause_description=f"Increased load or degradation from upstream service causing cascading failures.",
            confidence=min(score / 100, 0.85),
            rank_order=2,
            evidence_json={"upstream_dependency": upstream_svc},
            recommended_action_type=ActionType.SCALE_REPLICAS,
            recommended_action_reason="Scale up to handle increased upstream load"
        )
        hypotheses.append(h)
    
    # Hypothesis 3: Resource exhaustion
    signals = await db.incident_signals.find({"incident_id": incident_id}, {"_id": 0}).to_list(50)
    resource_signals = [s for s in signals if s.get("metric_name") in ["cpu_utilization", "memory_utilization", "connection_pool_saturation"]]
    
    if resource_signals:
        score = weights["anomaly_severity"] * 90
        
        h = Hypothesis(
            incident_id=incident_id,
            cause_title="Resource Exhaustion",
            cause_description=f"Service resources are saturated, leading to degraded performance and failures.",
            confidence=min(score / 100, 0.80),
            rank_order=3,
            evidence_json={"signals": resource_signals},
            recommended_action_type=ActionType.RESTART_SERVICE,
            recommended_action_reason="Restart service instances to clear resource leaks"
        )
        hypotheses.append(h)
    
    # Hypothesis 4: Historical pattern match
    if correlation["similar_incidents"]:
        similar = correlation["similar_incidents"][0]
        score = weights["historical_similarity"] * 85
        
        h = Hypothesis(
            incident_id=incident_id,
            cause_title="Historical Pattern Match",
            cause_description=f"This incident matches a historical pattern. Previous incident '{similar.get('title', 'Similar incident')}' had similar characteristics.",
            confidence=min(score / 100, 0.75),
            rank_order=4,
            evidence_json={"similar_incident": similar},
            recommended_action_type=None,
            recommended_action_reason="Review historical resolution for guidance"
        )
        hypotheses.append(h)
    
    # Persist hypotheses
    for h in hypotheses:
        await db.hypotheses.insert_one(h.model_dump())
    
    # Update incident with primary hypothesis
    if hypotheses:
        await db.incidents.update_one(
            {"id": incident_id},
            {"$set": {"primary_hypothesis_id": hypotheses[0].id}}
        )
    
    return [h.model_dump() for h in hypotheses]

# ==================== POLICY ENGINE ====================

def evaluate_policy(action_type: ActionType, service: dict, user_role: str, incident_severity: str) -> dict:
    """Policy engine: Evaluates action allowability based on rules"""
    
    tier = service.get("criticality_tier", "tier_2")
    
    # Policy rules
    rules = {
        "tier_0": {
            ActionType.ROLLBACK: PolicyDecision.REQUIRES_ELEVATED_APPROVAL,
            ActionType.RESTART_SERVICE: PolicyDecision.REQUIRES_ELEVATED_APPROVAL,
            ActionType.SCALE_REPLICAS: PolicyDecision.REQUIRES_APPROVAL,
            ActionType.FEATURE_FLAG_TOGGLE: PolicyDecision.REQUIRES_APPROVAL
        },
        "tier_1": {
            ActionType.ROLLBACK: PolicyDecision.REQUIRES_APPROVAL,
            ActionType.RESTART_SERVICE: PolicyDecision.REQUIRES_APPROVAL,
            ActionType.SCALE_REPLICAS: PolicyDecision.ALLOWED if user_role == "incident_commander" else PolicyDecision.REQUIRES_APPROVAL,
            ActionType.FEATURE_FLAG_TOGGLE: PolicyDecision.ALLOWED
        },
        "tier_2": {
            ActionType.ROLLBACK: PolicyDecision.REQUIRES_APPROVAL if incident_severity in ["critical", "high"] else PolicyDecision.ALLOWED,
            ActionType.RESTART_SERVICE: PolicyDecision.ALLOWED,
            ActionType.SCALE_REPLICAS: PolicyDecision.ALLOWED,
            ActionType.FEATURE_FLAG_TOGGLE: PolicyDecision.ALLOWED
        }
    }
    
    decision = rules.get(tier, rules["tier_2"]).get(action_type, PolicyDecision.REQUIRES_APPROVAL)
    
    # Determine approver role
    approver_role = None
    if decision == PolicyDecision.REQUIRES_APPROVAL:
        approver_role = UserRole.INCIDENT_COMMANDER
    elif decision == PolicyDecision.REQUIRES_ELEVATED_APPROVAL:
        approver_role = UserRole.RISK_REVIEWER
    
    reason = f"Policy evaluation for {action_type.value} on {tier} service"
    if decision == PolicyDecision.BLOCKED:
        reason = f"Action {action_type.value} is not permitted on {tier} services"
    
    return {
        "decision": decision,
        "reason": reason,
        "approver_role_required": approver_role
    }

# ==================== AI COPILOT ====================

async def invoke_copilot(incident_id: str, user_message: str, user_id: str) -> dict:
    """AI orchestration: Grounded incident context and LLM interaction"""
    from emergentintegrations.llm.chat import LlmChat, UserMessage
    
    # Gather grounded context
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        return {"response": "Incident not found", "evidence_refs": [], "confidence": 0, "suggested_actions": []}
    
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    hypotheses = await db.hypotheses.find({"incident_id": incident_id}, {"_id": 0}).sort("rank_order", 1).to_list(10)
    signals = await db.incident_signals.find({"incident_id": incident_id}, {"_id": 0}).to_list(20)
    recent_changes = await db.change_events.find({"service_id": incident["service_id"]}, {"_id": 0}).sort("timestamp", -1).to_list(5)
    
    # Build grounded context
    context = f"""
INCIDENT CONTEXT (GROUNDED EVIDENCE):
- Incident ID: {incident['id']}
- Title: {incident['title']}
- Service: {service['name'] if service else 'Unknown'} (Tier: {service.get('criticality_tier', 'unknown') if service else 'unknown'})
- Severity: {incident['severity']}
- Status: {incident['status']}
- Business Capability: {incident['business_capability']}
- Summary: {incident['summary']}
- Blast Radius Score: {incident['blast_radius_score']}

SIGNALS ({len(signals)} total):
{json.dumps([{'type': s['signal_type'], 'metric': s.get('metric_name'), 'value': s.get('metric_value'), 'severity': s['severity']} for s in signals[:5]], indent=2)}

RANKED HYPOTHESES ({len(hypotheses)} total):
{json.dumps([{'rank': h['rank_order'], 'title': h['cause_title'], 'confidence': h['confidence'], 'recommended_action': h.get('recommended_action_type')} for h in hypotheses], indent=2)}

RECENT CHANGES ({len(recent_changes)} total):
{json.dumps([{'type': c['change_type'], 'version': c['version'], 'actor': c['actor'], 'time': c['timestamp']} for c in recent_changes], indent=2)}
"""
    
    system_message = """You are an expert SRE AI assistant for a banking-grade incident management platform called Red Mantis.

CRITICAL RULES:
1. You MUST only reference information from the GROUNDED EVIDENCE provided. Never invent facts.
2. Every claim must be traceable to the evidence provided.
3. Be concise, technical, and actionable.
4. When recommending actions, always note that they require policy approval.
5. Express uncertainty when evidence is insufficient.
6. Focus on root cause analysis and actionable next steps.

Format your response with clear sections when appropriate:
- Analysis
- Evidence Summary
- Recommended Next Steps"""
    
    try:
        api_key = os.environ.get('EMERGENT_LLM_KEY')
        if not api_key:
            return {
                "response": "AI copilot is not configured. Please contact administrator.",
                "evidence_refs": [],
                "confidence": 0,
                "suggested_actions": []
            }
        
        start_time = datetime.now(timezone.utc)
        
        chat = LlmChat(
            api_key=api_key,
            session_id=f"copilot-{incident_id}-{user_id}",
            system_message=system_message
        ).with_model("openai", "gpt-5.2")
        
        full_prompt = f"{context}\n\nUSER QUESTION: {user_message}"
        user_msg = UserMessage(text=full_prompt)
        
        response = await chat.send_message(user_msg)
        
        end_time = datetime.now(timezone.utc)
        response_time_ms = int((end_time - start_time).total_seconds() * 1000)
        
        # Log model invocation
        prompt_hash = hashlib.sha256(full_prompt.encode()).hexdigest()[:16]
        invocation = ModelInvocation(
            model_name="gpt-5.2",
            model_version="latest",
            prompt_template_version="1.0",
            prompt_hash=prompt_hash,
            retrieval_context_ids=[incident_id],
            structured_input_json={"context_length": len(context), "user_message": user_message},
            structured_output_json={"response_length": len(response)},
            response_time_ms=response_time_ms
        )
        await db.model_invocations.insert_one(invocation.model_dump())
        
        # Create audit event
        await create_audit_event(
            event_type="copilot_query",
            actor_id=user_id,
            related_incident_id=incident_id,
            related_model_invocation_id=invocation.id,
            details_json={"user_message": user_message[:200]}
        )
        
        # Extract suggested actions from hypotheses
        suggested_actions = []
        for h in hypotheses[:2]:
            if h.get("recommended_action_type"):
                suggested_actions.append({
                    "action_type": h["recommended_action_type"],
                    "reason": h.get("recommended_action_reason", ""),
                    "confidence": h["confidence"]
                })
        
        return {
            "response": response,
            "evidence_refs": [incident_id] + [h["id"] for h in hypotheses],
            "confidence": 0.85,
            "suggested_actions": suggested_actions
        }
        
    except Exception as e:
        logger.error(f"Copilot error: {str(e)}")
        return {
            "response": f"Unable to process request. Please try again. Error: {str(e)}",
            "evidence_refs": [incident_id],
            "confidence": 0,
            "suggested_actions": []
        }

# ==================== AUTH ROUTES ====================

@api_router.post("/auth/register", response_model=TokenResponse)
async def register(user: UserCreate):
    existing = await db.users.find_one({"email": user.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user_dict = {
        "id": str(uuid.uuid4()),
        "email": user.email,
        "password": hash_password(user.password),
        "name": user.name,
        "role": user.role.value,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user_dict)
    
    token = create_token(user_dict["id"], user_dict["role"])
    user_response = UserResponse(
        id=user_dict["id"],
        email=user_dict["email"],
        name=user_dict["name"],
        role=user.role,
        created_at=user_dict["created_at"]
    )
    
    await create_audit_event("user_registered", user_dict["id"], details_json={"email": user.email})
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.post("/auth/login", response_model=TokenResponse)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["role"])
    user_response = UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=UserRole(user["role"]),
        created_at=user["created_at"]
    )
    
    await create_audit_event("user_login", user["id"])
    
    return TokenResponse(access_token=token, user=user_response)

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=UserRole(user["role"]),
        created_at=user["created_at"]
    )

# ==================== SERVICES & TOPOLOGY ROUTES ====================

@api_router.get("/services", response_model=List[Service])
async def get_services(user: dict = Depends(get_current_user)):
    services = await db.services.find({}, {"_id": 0}).to_list(100)
    return services

@api_router.get("/services/{service_id}")
async def get_service(service_id: str, user: dict = Depends(get_current_user)):
    service = await db.services.find_one({"id": service_id}, {"_id": 0})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    return service

@api_router.get("/topology")
async def get_topology(user: dict = Depends(get_current_user)):
    services = await db.services.find({}, {"_id": 0}).to_list(100)
    dependencies = await db.service_dependencies.find({}, {"_id": 0}).to_list(500)
    return {"services": services, "dependencies": dependencies}

@api_router.post("/topology/import")
async def import_topology(data: TopologyImport, user: dict = Depends(require_roles([UserRole.PLATFORM_ENGINEER, UserRole.INCIDENT_COMMANDER]))):
    for svc in data.services:
        await db.services.update_one({"id": svc.id}, {"$set": svc.model_dump()}, upsert=True)
    for dep in data.dependencies:
        await db.service_dependencies.update_one({"id": dep.id}, {"$set": dep.model_dump()}, upsert=True)
    
    await create_audit_event("topology_import", user["id"], details_json={"services_count": len(data.services), "deps_count": len(data.dependencies)})
    
    return {"message": "Topology imported", "services": len(data.services), "dependencies": len(data.dependencies)}

# ==================== INGESTION ROUTES ====================

@api_router.post("/events/metrics")
async def ingest_metric(event: MetricEvent, user: dict = Depends(get_current_user)):
    event_dict = event.model_dump()
    event_dict["id"] = str(uuid.uuid4())
    event_dict["timestamp"] = event.timestamp or datetime.now(timezone.utc).isoformat()
    event_dict["ingested_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.metric_events.insert_one(event_dict)
    
    # Run detection
    incident = await detect_incident_from_metric(event.service_id, event.metric_name, event.metric_value)
    
    return {"message": "Metric ingested", "event_id": event_dict["id"], "incident_created": incident is not None, "incident": incident}

@api_router.post("/events/logs")
async def ingest_log(event: LogEvent, user: dict = Depends(get_current_user)):
    event_dict = event.model_dump()
    event_dict["id"] = str(uuid.uuid4())
    event_dict["timestamp"] = event.timestamp or datetime.now(timezone.utc).isoformat()
    event_dict["ingested_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.log_events.insert_one(event_dict)
    
    return {"message": "Log ingested", "event_id": event_dict["id"]}

@api_router.post("/events/changes")
async def ingest_change(event: ChangeEventCreate, user: dict = Depends(get_current_user)):
    change = ChangeEvent(
        service_id=event.service_id,
        change_type=event.change_type,
        version=event.version,
        actor=event.actor,
        timestamp=datetime.now(timezone.utc).isoformat(),
        ticket_ref=event.ticket_ref,
        metadata_json=event.metadata
    )
    await db.change_events.insert_one(change.model_dump())
    
    await create_audit_event("change_event", user["id"], details_json={"service_id": event.service_id, "change_type": event.change_type})
    
    return {"message": "Change event ingested", "change_id": change.id}

# ==================== INCIDENT ROUTES ====================

@api_router.get("/incidents")
async def get_incidents(
    status: Optional[str] = None,
    severity: Optional[str] = None,
    service_id: Optional[str] = None,
    limit: int = 50,
    user: dict = Depends(get_current_user)
):
    query = {}
    if status:
        query["status"] = status
    if severity:
        query["severity"] = severity
    if service_id:
        query["service_id"] = service_id
    
    incidents = await db.incidents.find(query, {"_id": 0}).sort("started_at", -1).to_list(limit)
    return incidents

@api_router.get("/incidents/{incident_id}")
async def get_incident(incident_id: str, user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    # Enrich with related data
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    signals = await db.incident_signals.find({"incident_id": incident_id}, {"_id": 0}).to_list(50)
    hypotheses = await db.hypotheses.find({"incident_id": incident_id}, {"_id": 0}).sort("rank_order", 1).to_list(20)
    actions = await db.action_proposals.find({"incident_id": incident_id}, {"_id": 0}).to_list(50)
    
    return {
        **incident,
        "service": service,
        "signals": signals,
        "hypotheses": hypotheses,
        "actions": actions
    }

@api_router.post("/incidents", response_model=Incident)
async def create_incident(data: IncidentCreate, user: dict = Depends(get_current_user)):
    service = await db.services.find_one({"id": data.service_id}, {"_id": 0})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    
    incident = Incident(
        title=data.title,
        service_id=data.service_id,
        business_capability=service.get("business_capability", "core_banking"),
        severity=data.severity,
        summary=data.summary,
        detected_by=user["id"]
    )
    await db.incidents.insert_one(incident.model_dump())
    
    await create_audit_event("incident_created", user["id"], related_incident_id=incident.id, details_json={"title": data.title})
    
    return incident

@api_router.patch("/incidents/{incident_id}")
async def update_incident(incident_id: str, updates: Dict[str, Any], user: dict = Depends(get_current_user)):
    allowed_fields = ["status", "severity", "incident_commander", "summary", "resolved_at"]
    filtered_updates = {k: v for k, v in updates.items() if k in allowed_fields}
    
    if "status" in filtered_updates and filtered_updates["status"] == "resolved":
        filtered_updates["resolved_at"] = datetime.now(timezone.utc).isoformat()
    
    result = await db.incidents.update_one({"id": incident_id}, {"$set": filtered_updates})
    if result.matched_count == 0:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    await create_audit_event("incident_updated", user["id"], related_incident_id=incident_id, details_json=filtered_updates)
    
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    return incident

@api_router.post("/incidents/{incident_id}/refresh-correlation")
async def refresh_correlation(incident_id: str, user: dict = Depends(get_current_user)):
    result = await correlate_incident(incident_id)
    if not result:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    await create_audit_event("correlation_refreshed", user["id"], related_incident_id=incident_id)
    
    return result

@api_router.post("/incidents/{incident_id}/refresh-rca")
async def refresh_rca(incident_id: str, user: dict = Depends(get_current_user)):
    # Clear old hypotheses
    await db.hypotheses.delete_many({"incident_id": incident_id})
    
    hypotheses = await generate_rca_hypotheses(incident_id)
    
    await create_audit_event("rca_refreshed", user["id"], related_incident_id=incident_id, details_json={"hypothesis_count": len(hypotheses)})
    
    return {"hypotheses": hypotheses}

# ==================== COPILOT ROUTES ====================

@api_router.post("/copilot/chat", response_model=CopilotResponse)
async def copilot_chat(message: CopilotMessage, user: dict = Depends(get_current_user)):
    result = await invoke_copilot(message.incident_id, message.message, user["id"])
    return CopilotResponse(**result)

@api_router.get("/copilot/context/{incident_id}")
async def get_copilot_context(incident_id: str, user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    hypotheses = await db.hypotheses.find({"incident_id": incident_id}, {"_id": 0}).sort("rank_order", 1).to_list(10)
    signals = await db.incident_signals.find({"incident_id": incident_id}, {"_id": 0}).to_list(20)
    
    return {
        "incident": incident,
        "service": service,
        "hypotheses": hypotheses,
        "signals": signals
    }

# ==================== ACTION ROUTES ====================

@api_router.post("/actions/propose")
async def propose_action(proposal: ActionProposalCreate, user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": proposal.incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    if not service:
        raise HTTPException(status_code=404, detail="Service not found")
    
    # Evaluate policy
    policy_result = evaluate_policy(proposal.action_type, service, user["role"], incident["severity"])
    
    action = ActionProposal(
        incident_id=proposal.incident_id,
        hypothesis_id=proposal.hypothesis_id,
        action_type=proposal.action_type,
        target_ref=proposal.target_ref,
        policy_decision=policy_result["decision"],
        policy_reason=policy_result["reason"],
        approval_required=policy_result["decision"] in [PolicyDecision.REQUIRES_APPROVAL, PolicyDecision.REQUIRES_ELEVATED_APPROVAL],
        approver_role_required=policy_result["approver_role_required"],
        proposed_by=user["id"],
        status=ActionStatus.BLOCKED if policy_result["decision"] == PolicyDecision.BLOCKED else ActionStatus.PENDING
    )
    await db.action_proposals.insert_one(action.model_dump())
    
    await create_audit_event(
        "action_proposed",
        user["id"],
        related_incident_id=proposal.incident_id,
        related_action_id=action.id,
        details_json={"action_type": proposal.action_type.value, "policy_decision": policy_result["decision"].value}
    )
    
    return action.model_dump()

@api_router.get("/actions/{action_id}")
async def get_action(action_id: str, user: dict = Depends(get_current_user)):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    executions = await db.action_executions.find({"proposal_id": action_id}, {"_id": 0}).to_list(20)
    verifications = []
    for exe in executions:
        v = await db.verification_results.find_one({"action_execution_id": exe["id"]}, {"_id": 0})
        if v:
            verifications.append(v)
    
    return {**action, "executions": executions, "verifications": verifications}

@api_router.post("/actions/{action_id}/evaluate-policy")
async def evaluate_action_policy(action_id: str, user: dict = Depends(get_current_user)):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    incident = await db.incidents.find_one({"id": action["incident_id"]}, {"_id": 0})
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    
    policy_result = evaluate_policy(ActionType(action["action_type"]), service, user["role"], incident["severity"])
    
    await db.action_proposals.update_one(
        {"id": action_id},
        {"$set": {
            "policy_decision": policy_result["decision"].value,
            "policy_reason": policy_result["reason"],
            "approval_required": policy_result["decision"] in [PolicyDecision.REQUIRES_APPROVAL, PolicyDecision.REQUIRES_ELEVATED_APPROVAL],
            "approver_role_required": policy_result["approver_role_required"].value if policy_result["approver_role_required"] else None
        }}
    )
    
    return policy_result

@api_router.post("/actions/{action_id}/approve")
async def approve_action(action_id: str, user: dict = Depends(require_roles([UserRole.INCIDENT_COMMANDER, UserRole.RISK_REVIEWER]))):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    if action["status"] != "pending":
        raise HTTPException(status_code=400, detail=f"Action cannot be approved. Current status: {action['status']}")
    
    # Check if user has required role
    if action.get("approver_role_required"):
        required_role = action["approver_role_required"]
        if required_role == "risk_reviewer" and user["role"] != "risk_reviewer":
            raise HTTPException(status_code=403, detail="This action requires Risk Reviewer approval")
    
    await db.action_proposals.update_one(
        {"id": action_id},
        {"$set": {"status": "approved"}}
    )
    
    await create_audit_event(
        "action_approved",
        user["id"],
        related_incident_id=action["incident_id"],
        related_action_id=action_id
    )
    
    return {"message": "Action approved", "action_id": action_id}

@api_router.post("/actions/{action_id}/reject")
async def reject_action(action_id: str, reason: str = "Rejected by reviewer", user: dict = Depends(require_roles([UserRole.INCIDENT_COMMANDER, UserRole.RISK_REVIEWER]))):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    await db.action_proposals.update_one(
        {"id": action_id},
        {"$set": {"status": "rejected", "policy_reason": reason}}
    )
    
    await create_audit_event(
        "action_rejected",
        user["id"],
        related_incident_id=action["incident_id"],
        related_action_id=action_id,
        details_json={"reason": reason}
    )
    
    return {"message": "Action rejected", "action_id": action_id}

@api_router.post("/actions/{action_id}/execute")
async def execute_action(action_id: str, user: dict = Depends(require_roles([UserRole.PLATFORM_ENGINEER, UserRole.INCIDENT_COMMANDER]))):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    if action["status"] != "approved":
        raise HTTPException(status_code=400, detail=f"Action must be approved before execution. Current status: {action['status']}")
    
    # Update action to running
    await db.action_proposals.update_one({"id": action_id}, {"$set": {"status": "running"}})
    
    # Mock execution
    execution = ActionExecution(
        proposal_id=action_id,
        adapter_id=f"mock_{action['action_type']}_adapter",
        execution_status=ActionStatus.SUCCEEDED,
        executed_by=user["id"],
        result_json={
            "mock": True,
            "message": f"Mock execution of {action['action_type']} completed successfully",
            "target": action["target_ref"],
            "timestamp": datetime.now(timezone.utc).isoformat()
        }
    )
    await db.action_executions.insert_one(execution.model_dump())
    
    # Update action status
    await db.action_proposals.update_one({"id": action_id}, {"$set": {"status": "succeeded"}})
    
    await create_audit_event(
        "action_executed",
        user["id"],
        related_incident_id=action["incident_id"],
        related_action_id=action_id,
        details_json={"execution_id": execution.id, "mock": True}
    )
    
    return {"message": "Action executed (mock)", "execution": execution.model_dump()}

# ==================== VERIFICATION ROUTES ====================

@api_router.post("/actions/{action_id}/verify")
async def verify_action(action_id: str, user: dict = Depends(get_current_user)):
    action = await db.action_proposals.find_one({"id": action_id}, {"_id": 0})
    if not action:
        raise HTTPException(status_code=404, detail="Action not found")
    
    execution = await db.action_executions.find_one({"proposal_id": action_id}, {"_id": 0})
    if not execution:
        raise HTTPException(status_code=400, detail="No execution found for this action")
    
    # Mock verification - compare before/after metrics
    before_metrics = {
        "error_rate": 15.2,
        "latency_p95": 1500,
        "cpu_utilization": 85
    }
    after_metrics = {
        "error_rate": 2.1,
        "latency_p95": 250,
        "cpu_utilization": 45
    }
    
    # Calculate verification status
    improvements = 0
    total = 0
    for key in before_metrics:
        if key in after_metrics:
            total += 1
            if after_metrics[key] < before_metrics[key]:
                improvements += 1
    
    if total > 0:
        improvement_ratio = improvements / total
        if improvement_ratio >= 0.8:
            status = VerificationStatus.SUCCESS
        elif improvement_ratio >= 0.5:
            status = VerificationStatus.PARTIAL
        else:
            status = VerificationStatus.FAILED
    else:
        status = VerificationStatus.PARTIAL
    
    verification = VerificationResult(
        action_execution_id=execution["id"],
        incident_id=action["incident_id"],
        verification_status=status,
        before_metrics_json=before_metrics,
        after_metrics_json=after_metrics,
        summary=f"Verification {status.value}: {improvements}/{total} metrics improved",
        confidence=improvement_ratio if total > 0 else 0.5
    )
    await db.verification_results.insert_one(verification.model_dump())
    
    # Update incident status if verification succeeded
    if status == VerificationStatus.SUCCESS:
        await db.incidents.update_one(
            {"id": action["incident_id"]},
            {"$set": {"status": "resolved", "resolved_at": datetime.now(timezone.utc).isoformat()}}
        )
    
    await create_audit_event(
        "action_verified",
        user["id"],
        related_incident_id=action["incident_id"],
        related_action_id=action_id,
        details_json={"verification_status": status.value}
    )
    
    return verification.model_dump()

# ==================== EVIDENCE & AUDIT ROUTES ====================

@api_router.get("/incidents/{incident_id}/evidence-pack")
async def get_evidence_pack(incident_id: str, user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    service = await db.services.find_one({"id": incident["service_id"]}, {"_id": 0})
    signals = await db.incident_signals.find({"incident_id": incident_id}, {"_id": 0}).to_list(100)
    hypotheses = await db.hypotheses.find({"incident_id": incident_id}, {"_id": 0}).sort("rank_order", 1).to_list(20)
    actions = await db.action_proposals.find({"incident_id": incident_id}, {"_id": 0}).to_list(50)
    
    executions = []
    verifications = []
    for a in actions:
        exes = await db.action_executions.find({"proposal_id": a["id"]}, {"_id": 0}).to_list(10)
        executions.extend(exes)
        for e in exes:
            v = await db.verification_results.find_one({"action_execution_id": e["id"]}, {"_id": 0})
            if v:
                verifications.append(v)
    
    model_invocations = await db.model_invocations.find(
        {"retrieval_context_ids": incident_id},
        {"_id": 0}
    ).to_list(50)
    
    audit_events = await db.audit_events.find(
        {"related_incident_id": incident_id},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(100)
    
    return {
        "incident": incident,
        "service": service,
        "signals": signals,
        "hypotheses": hypotheses,
        "actions": actions,
        "executions": executions,
        "verifications": verifications,
        "model_invocations": model_invocations,
        "audit_events": audit_events,
        "generated_at": datetime.now(timezone.utc).isoformat()
    }

@api_router.get("/incidents/{incident_id}/audit-events")
async def get_incident_audit_events(incident_id: str, user: dict = Depends(get_current_user)):
    events = await db.audit_events.find(
        {"related_incident_id": incident_id},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(200)
    return events

@api_router.get("/incidents/{incident_id}/similar-incidents")
async def get_similar_incidents(incident_id: str, user: dict = Depends(get_current_user)):
    incident = await db.incidents.find_one({"id": incident_id}, {"_id": 0})
    if not incident:
        raise HTTPException(status_code=404, detail="Incident not found")
    
    # Find similar incidents by service and business capability
    similar = await db.incidents.find({
        "$or": [
            {"service_id": incident["service_id"]},
            {"business_capability": incident["business_capability"]}
        ],
        "id": {"$ne": incident_id},
        "status": "closed"
    }, {"_id": 0}).sort("started_at", -1).to_list(10)
    
    return similar

# ==================== DASHBOARD STATS ROUTES ====================

@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user: dict = Depends(get_current_user)):
    # Active incidents by severity
    severity_counts = {}
    for sev in IncidentSeverity:
        count = await db.incidents.count_documents({"severity": sev.value, "status": {"$in": ["open", "investigating", "mitigating"]}})
        severity_counts[sev.value] = count
    
    # Total counts
    total_active = await db.incidents.count_documents({"status": {"$in": ["open", "investigating", "mitigating"]}})
    total_resolved = await db.incidents.count_documents({"status": {"$in": ["resolved", "closed"]}})
    
    # Pending approvals
    pending_approvals = await db.action_proposals.count_documents({"status": "pending", "approval_required": True})
    
    # Recent changes (last 24 hours)
    yesterday = (datetime.now(timezone.utc) - timedelta(days=1)).isoformat()
    recent_changes = await db.change_events.count_documents({"timestamp": {"$gte": yesterday}})
    
    # Services by tier
    tier_counts = {}
    for tier in CriticalityTier:
        count = await db.services.count_documents({"criticality_tier": tier.value})
        tier_counts[tier.value] = count
    
    return {
        "incidents": {
            "total_active": total_active,
            "total_resolved": total_resolved,
            "by_severity": severity_counts
        },
        "actions": {
            "pending_approvals": pending_approvals
        },
        "changes": {
            "last_24h": recent_changes
        },
        "services": {
            "by_tier": tier_counts,
            "total": sum(tier_counts.values())
        }
    }

@api_router.get("/dashboard/recent-activity")
async def get_recent_activity(limit: int = 20, user: dict = Depends(get_current_user)):
    audit_events = await db.audit_events.find({}, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return audit_events

# ==================== SEED DATA ROUTE ====================

@api_router.post("/seed")
async def seed_data():
    """Seed the database with initial banking topology and sample incidents"""
    
    # Clear existing data
    await db.services.delete_many({})
    await db.service_dependencies.delete_many({})
    await db.incidents.delete_many({})
    await db.incident_signals.delete_many({})
    await db.change_events.delete_many({})
    await db.hypotheses.delete_many({})
    
    # Seed Services
    services = [
        Service(id="svc-1", name="digital-banking-api", service_type="api_gateway", criticality_tier=CriticalityTier.TIER_1, owner_group="digital-banking", business_capability="digital_banking", data_classification="confidential"),
        Service(id="svc-2", name="payments-orchestrator", service_type="orchestrator", criticality_tier=CriticalityTier.TIER_0, owner_group="payments", business_capability="payments", data_classification="restricted"),
        Service(id="svc-3", name="auth-service", service_type="authentication", criticality_tier=CriticalityTier.TIER_0, owner_group="security", business_capability="authentication", data_classification="restricted"),
        Service(id="svc-4", name="customer-profile-service", service_type="data_service", criticality_tier=CriticalityTier.TIER_2, owner_group="customer-data", business_capability="customer_management", data_classification="confidential"),
        Service(id="svc-5", name="ledger-posting-service", service_type="ledger", criticality_tier=CriticalityTier.TIER_0, owner_group="core-banking", business_capability="ledger", data_classification="restricted"),
        Service(id="svc-6", name="card-processor-adapter", service_type="adapter", criticality_tier=CriticalityTier.TIER_1, owner_group="cards", business_capability="card_processing", data_classification="restricted", third_party_dependency_flag=True),
        Service(id="svc-7", name="redis-cache", service_type="cache", criticality_tier=CriticalityTier.TIER_2, owner_group="platform", business_capability="caching", data_classification="internal"),
        Service(id="svc-8", name="postgres-cluster", service_type="database", criticality_tier=CriticalityTier.TIER_0, owner_group="platform", business_capability="data_persistence", data_classification="restricted"),
        Service(id="svc-9", name="message-queue", service_type="messaging", criticality_tier=CriticalityTier.TIER_2, owner_group="platform", business_capability="async_messaging", data_classification="internal"),
    ]
    
    for svc in services:
        await db.services.insert_one(svc.model_dump())
    
    # Seed Dependencies
    dependencies = [
        ServiceDependency(from_service_id="svc-1", to_service_id="svc-3", dependency_type="auth", criticality_weight=1.0),
        ServiceDependency(from_service_id="svc-1", to_service_id="svc-2", dependency_type="api_call", criticality_weight=0.9),
        ServiceDependency(from_service_id="svc-2", to_service_id="svc-5", dependency_type="data", criticality_weight=1.0),
        ServiceDependency(from_service_id="svc-2", to_service_id="svc-6", dependency_type="integration", criticality_weight=0.8),
        ServiceDependency(from_service_id="svc-2", to_service_id="svc-7", dependency_type="cache", criticality_weight=0.6),
        ServiceDependency(from_service_id="svc-2", to_service_id="svc-9", dependency_type="messaging", criticality_weight=0.7),
        ServiceDependency(from_service_id="svc-5", to_service_id="svc-8", dependency_type="data", criticality_weight=1.0),
        ServiceDependency(from_service_id="svc-4", to_service_id="svc-8", dependency_type="data", criticality_weight=0.9),
    ]
    
    for dep in dependencies:
        await db.service_dependencies.insert_one(dep.model_dump())
    
    # Seed Change Events
    now = datetime.now(timezone.utc)
    changes = [
        ChangeEvent(
            service_id="svc-2",
            change_type="deployment",
            version="v2.4.1",
            actor="ci-pipeline",
            timestamp=(now - timedelta(minutes=45)).isoformat(),
            ticket_ref="DEPLOY-1234",
            metadata_json={"commit": "abc123", "rollback_version": "v2.4.0"}
        ),
        ChangeEvent(
            service_id="svc-7",
            change_type="configuration",
            version="config-v3",
            actor="platform-engineer",
            timestamp=(now - timedelta(hours=2)).isoformat(),
            ticket_ref="CONF-567",
            metadata_json={"changed_setting": "max_connections", "old_value": 100, "new_value": 200}
        ),
    ]
    
    for change in changes:
        await db.change_events.insert_one(change.model_dump())
    
    # Seed Incidents
    incident1 = Incident(
        id="inc-1",
        title="Elevated Error Rate in Payments Orchestrator",
        service_id="svc-2",
        business_capability="payments",
        severity=IncidentSeverity.CRITICAL,
        operational_risk_rating="high",
        customer_impact_level="significant",
        status=IncidentStatus.INVESTIGATING,
        summary="Error rate spiked to 12% following recent deployment. Customer transactions are failing.",
        blast_radius_score=40.0,
        change_ticket_id="DEPLOY-1234"
    )
    await db.incidents.insert_one(incident1.model_dump())
    
    # Seed signals for incident 1
    signals1 = [
        IncidentSignal(
            incident_id="inc-1",
            signal_type="metric_breach",
            source_type="prometheus",
            source_ref="metric:error_rate",
            metric_name="error_rate",
            metric_value=12.5,
            severity=IncidentSeverity.CRITICAL,
            observed_at=(now - timedelta(minutes=30)).isoformat()
        ),
        IncidentSignal(
            incident_id="inc-1",
            signal_type="metric_breach",
            source_type="prometheus",
            source_ref="metric:latency_p95",
            metric_name="latency_p95",
            metric_value=1850.0,
            severity=IncidentSeverity.HIGH,
            observed_at=(now - timedelta(minutes=28)).isoformat()
        ),
    ]
    
    for sig in signals1:
        await db.incident_signals.insert_one(sig.model_dump())
    
    incident2 = Incident(
        id="inc-2",
        title="Redis Cache Connection Pool Saturation",
        service_id="svc-7",
        business_capability="caching",
        severity=IncidentSeverity.HIGH,
        operational_risk_rating="medium",
        customer_impact_level="moderate",
        status=IncidentStatus.OPEN,
        summary="Redis connection pool at 92% capacity causing timeouts in payments-orchestrator.",
        blast_radius_score=30.0
    )
    await db.incidents.insert_one(incident2.model_dump())
    
    signals2 = [
        IncidentSignal(
            incident_id="inc-2",
            signal_type="metric_breach",
            source_type="redis",
            source_ref="metric:connection_pool_saturation",
            metric_name="connection_pool_saturation",
            metric_value=92.0,
            severity=IncidentSeverity.HIGH,
            observed_at=(now - timedelta(minutes=15)).isoformat()
        ),
    ]
    
    for sig in signals2:
        await db.incident_signals.insert_one(sig.model_dump())
    
    # Generate hypotheses for incident 1
    await generate_rca_hypotheses("inc-1")
    
    # Create a demo user
    demo_user = {
        "id": "user-demo",
        "email": "sre@redmantis.io",
        "password": hash_password("demo123"),
        "name": "Demo SRE Engineer",
        "role": "platform_engineer",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.update_one({"email": demo_user["email"]}, {"$set": demo_user}, upsert=True)
    
    # Create incident commander user
    commander_user = {
        "id": "user-commander",
        "email": "commander@redmantis.io",
        "password": hash_password("demo123"),
        "name": "Incident Commander",
        "role": "incident_commander",
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.update_one({"email": commander_user["email"]}, {"$set": commander_user}, upsert=True)
    
    return {
        "message": "Database seeded successfully",
        "services": len(services),
        "dependencies": len(dependencies),
        "incidents": 2,
        "demo_credentials": {
            "platform_engineer": {"email": "sre@redmantis.io", "password": "demo123"},
            "incident_commander": {"email": "commander@redmantis.io", "password": "demo123"}
        }
    }

# ==================== HEALTH CHECK ====================

@api_router.get("/")
async def root():
    return {"message": "Red Mantis SRE AI Platform API", "version": "1.0.0"}

@api_router.get("/health")
async def health():
    return {"status": "healthy", "timestamp": datetime.now(timezone.utc).isoformat()}

# Include router and middleware
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
