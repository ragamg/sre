import React, { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft,
  Spinner,
  FileText,
  Download,
  Clock,
  Shield,
  Robot,
  CheckCircle,
  Warning
} from '@phosphor-icons/react';
import { incidentsAPI } from '../lib/api';
import { 
  getSeverityColor, 
  getStatusColor, 
  getActionStatusColor,
  formatDateFull, 
  capitalize 
} from '../lib/utils';

export default function EvidencePackPage() {
  const { id } = useParams();
  const [evidencePack, setEvidencePack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState('summary');

  useEffect(() => {
    loadEvidencePack();
  }, [id]);

  const loadEvidencePack = async () => {
    try {
      setLoading(true);
      const response = await incidentsAPI.getEvidencePack(id);
      setEvidencePack(response.data);
    } catch (error) {
      console.error('Failed to load evidence pack:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleExport = () => {
    const dataStr = JSON.stringify(evidencePack, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `incident-${id}-evidence-pack.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="evidence-loading">
        <Spinner size={32} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (!evidencePack) {
    return (
      <div className="text-center py-12">
        <Warning size={48} className="mx-auto mb-4 text-slate-300" />
        <h3 className="text-lg font-semibold text-slate-700">Evidence pack not found</h3>
      </div>
    );
  }

  const sections = [
    { id: 'summary', label: 'Summary', icon: FileText },
    { id: 'signals', label: 'Signals', icon: Warning },
    { id: 'hypotheses', label: 'Hypotheses', icon: Shield },
    { id: 'actions', label: 'Actions', icon: CheckCircle },
    { id: 'ai', label: 'AI Invocations', icon: Robot },
    { id: 'audit', label: 'Audit Trail', icon: Clock },
  ];

  return (
    <div className="space-y-6" data-testid="evidence-pack-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Link to={`/incidents/${id}`} className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 text-sm mb-2">
            <ArrowLeft size={16} />
            Back to Incident
          </Link>
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
            Evidence Pack
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Complete audit trail for incident {id.slice(0, 8)}
          </p>
        </div>
        
        <button
          onClick={handleExport}
          className="btn-primary flex items-center gap-2"
          data-testid="export-evidence-button"
        >
          <Download size={18} />
          Export JSON
        </button>
      </div>

      {/* Incident Summary Bar */}
      <div className="panel">
        <div className="flex items-center gap-4">
          <span className={`incident-severity-badge ${getSeverityColor(evidencePack.incident.severity)}`}>
            {evidencePack.incident.severity}
          </span>
          <span className={`incident-severity-badge ${getStatusColor(evidencePack.incident.status)}`}>
            {capitalize(evidencePack.incident.status)}
          </span>
          <span className="text-slate-900 font-semibold">{evidencePack.incident.title}</span>
          <span className="text-slate-500 text-sm ml-auto">
            Generated: {formatDateFull(evidencePack.generated_at)}
          </span>
        </div>
      </div>

      <div className="grid lg:grid-cols-4 gap-6">
        {/* Section Nav */}
        <div className="lg:col-span-1">
          <div className="panel sticky top-6">
            <div className="panel-header">Sections</div>
            <div className="space-y-1">
              {sections.map(section => (
                <button
                  key={section.id}
                  onClick={() => setActiveSection(section.id)}
                  className={`w-full flex items-center gap-2 px-3 py-2 text-sm text-left transition-colors ${
                    activeSection === section.id 
                      ? 'bg-rose-50 text-rose-700 font-medium' 
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                  data-testid={`section-nav-${section.id}`}
                >
                  <section.icon size={16} />
                  {section.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Content */}
        <div className="lg:col-span-3 panel" data-testid="evidence-content">
          {activeSection === 'summary' && (
            <div className="space-y-6">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>Incident Summary</h2>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-xs text-slate-500">Service</span>
                  <p className="font-medium text-slate-900">{evidencePack.service?.name}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Business Capability</span>
                  <p className="font-medium text-slate-900">{capitalize(evidencePack.incident.business_capability)}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Started</span>
                  <p className="font-medium text-slate-900">{formatDateFull(evidencePack.incident.started_at)}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Resolved</span>
                  <p className="font-medium text-slate-900">{evidencePack.incident.resolved_at ? formatDateFull(evidencePack.incident.resolved_at) : 'Ongoing'}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Blast Radius</span>
                  <p className="font-medium text-slate-900">{evidencePack.incident.blast_radius_score}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Customer Impact</span>
                  <p className="font-medium text-slate-900">{capitalize(evidencePack.incident.customer_impact_level)}</p>
                </div>
              </div>
              
              <div>
                <span className="text-xs text-slate-500">Summary</span>
                <p className="mt-1 text-slate-700">{evidencePack.incident.summary}</p>
              </div>
            </div>
          )}

          {activeSection === 'signals' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                Signals ({evidencePack.signals?.length || 0})
              </h2>
              
              {evidencePack.signals?.length > 0 ? (
                <div className="space-y-3">
                  {evidencePack.signals.map(signal => (
                    <div key={signal.id} className="evidence-block">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-1.5 py-0.5 text-xs ${getSeverityColor(signal.severity)}`}>
                          {signal.severity}
                        </span>
                        <span className="font-medium text-slate-700">{signal.signal_type}</span>
                        <span className="text-xs text-slate-400 ml-auto">{formatDateFull(signal.observed_at)}</span>
                      </div>
                      {signal.metric_name && (
                        <p className="text-sm">
                          <span className="text-slate-500">{signal.metric_name}:</span>{' '}
                          <span className="font-bold text-slate-900">{signal.metric_value}</span>
                        </p>
                      )}
                      <pre className="text-xs text-slate-500 mt-2 overflow-x-auto">
                        {JSON.stringify(signal.normalized_payload_json, null, 2)}
                      </pre>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">No signals recorded</p>
              )}
            </div>
          )}

          {activeSection === 'hypotheses' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                RCA Hypotheses ({evidencePack.hypotheses?.length || 0})
              </h2>
              
              {evidencePack.hypotheses?.length > 0 ? (
                <div className="space-y-3">
                  {evidencePack.hypotheses.map(hypothesis => (
                    <div key={hypothesis.id} className="border border-slate-200 p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-6 h-6 flex items-center justify-center bg-slate-900 text-white text-xs font-bold">
                          {hypothesis.rank_order}
                        </span>
                        <span className="font-semibold text-slate-900">{hypothesis.cause_title}</span>
                        <span className="ml-auto text-sm text-slate-500">
                          Confidence: {(hypothesis.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                      <p className="text-sm text-slate-600 mb-3">{hypothesis.cause_description}</p>
                      {hypothesis.recommended_action_type && (
                        <p className="text-xs text-rose-600">
                          Recommended: {capitalize(hypothesis.recommended_action_type)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">No hypotheses generated</p>
              )}
            </div>
          )}

          {activeSection === 'actions' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                Actions & Executions ({evidencePack.actions?.length || 0})
              </h2>
              
              {evidencePack.actions?.length > 0 ? (
                <div className="space-y-4">
                  {evidencePack.actions.map(action => (
                    <div key={action.id} className="border border-slate-200 p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className={`px-2 py-0.5 text-xs font-bold ${getActionStatusColor(action.status)}`}>
                          {capitalize(action.status)}
                        </span>
                        <span className="font-semibold text-slate-900">{capitalize(action.action_type)}</span>
                      </div>
                      <p className="text-sm text-slate-600">Target: {action.target_ref}</p>
                      <p className="text-sm text-slate-500">Policy: {action.policy_decision} - {action.policy_reason}</p>
                      <p className="text-xs text-slate-400 mt-2">Created: {formatDateFull(action.created_at)}</p>
                      
                      {/* Executions */}
                      {evidencePack.executions?.filter(e => e.proposal_id === action.id).map(exec => (
                        <div key={exec.id} className="mt-3 pl-4 border-l-2 border-slate-200">
                          <p className="text-sm font-medium text-slate-700">Execution: {capitalize(exec.execution_status)}</p>
                          <p className="text-xs text-slate-500">Adapter: {exec.adapter_id}</p>
                          <p className="text-xs text-slate-500">Executed: {formatDateFull(exec.executed_at)}</p>
                        </div>
                      ))}
                      
                      {/* Verifications */}
                      {evidencePack.verifications?.filter(v => 
                        evidencePack.executions?.some(e => e.proposal_id === action.id && e.id === v.action_execution_id)
                      ).map(ver => (
                        <div key={ver.id} className="mt-3 pl-4 border-l-2 border-emerald-500">
                          <p className="text-sm font-medium text-emerald-700">Verification: {capitalize(ver.verification_status)}</p>
                          <p className="text-xs text-slate-600">{ver.summary}</p>
                          <p className="text-xs text-slate-500">Confidence: {(ver.confidence * 100).toFixed(0)}%</p>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">No actions taken</p>
              )}
            </div>
          )}

          {activeSection === 'ai' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                AI Model Invocations ({evidencePack.model_invocations?.length || 0})
              </h2>
              
              {evidencePack.model_invocations?.length > 0 ? (
                <div className="space-y-3">
                  {evidencePack.model_invocations.map(invocation => (
                    <div key={invocation.id} className="evidence-block">
                      <div className="flex items-center gap-2 mb-2">
                        <Robot size={16} className="text-rose-600" />
                        <span className="font-medium text-slate-700">{invocation.model_name}</span>
                        <span className={`px-1.5 py-0.5 text-xs ${
                          invocation.guardrail_status === 'passed' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'
                        }`}>
                          {invocation.guardrail_status}
                        </span>
                        <span className="text-xs text-slate-400 ml-auto">{formatDateFull(invocation.created_at)}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-xs">
                        <div>
                          <span className="text-slate-500">Model Version:</span> {invocation.model_version}
                        </div>
                        <div>
                          <span className="text-slate-500">Response Time:</span> {invocation.response_time_ms}ms
                        </div>
                        <div>
                          <span className="text-slate-500">Prompt Template:</span> v{invocation.prompt_template_version}
                        </div>
                        <div>
                          <span className="text-slate-500">Prompt Hash:</span> {invocation.prompt_hash}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500">No AI invocations recorded</p>
              )}
            </div>
          )}

          {activeSection === 'audit' && (
            <div className="space-y-4">
              <h2 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                Audit Trail ({evidencePack.audit_events?.length || 0})
              </h2>
              
              {evidencePack.audit_events?.length > 0 ? (
                <div className="data-table">
                  <table className="w-full">
                    <thead>
                      <tr>
                        <th>Event</th>
                        <th>Actor</th>
                        <th>Timestamp</th>
                        <th>Details</th>
                      </tr>
                    </thead>
                    <tbody>
                      {evidencePack.audit_events.map(event => (
                        <tr key={event.id}>
                          <td className="font-medium">{capitalize(event.event_type)}</td>
                          <td>{event.actor_id}</td>
                          <td className="text-xs">{formatDateFull(event.timestamp)}</td>
                          <td className="text-xs font-mono max-w-xs truncate">
                            {JSON.stringify(event.details_json)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-slate-500">No audit events recorded</p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
