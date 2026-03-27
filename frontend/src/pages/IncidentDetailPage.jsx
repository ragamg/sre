import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { 
  ArrowLeft,
  Lightning,
  Clock,
  GitBranch,
  Warning,
  CheckCircle,
  CaretRight,
  Spinner,
  ArrowsClockwise,
  ChatCircle,
  Shield,
  FileText,
  Play,
  PaperPlaneTilt,
  Robot,
  User,
  X
} from '@phosphor-icons/react';
import { incidentsAPI, copilotAPI, actionsAPI } from '../lib/api';
import { 
  getSeverityColor, 
  getStatusColor, 
  getActionStatusColor,
  getPolicyDecisionColor,
  formatDateFull, 
  timeAgo, 
  capitalize 
} from '../lib/utils';
import { useAuth } from '../contexts/AuthContext';

export default function IncidentDetailPage() {
  const { id } = useParams();
  const { user, hasRole } = useAuth();
  const [incident, setIncident] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [refreshingRCA, setRefreshingRCA] = useState(false);
  const [refreshingCorrelation, setRefreshingCorrelation] = useState(false);
  
  // Copilot state
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [copilotMessages, setCopilotMessages] = useState([]);
  const [copilotInput, setCopilotInput] = useState('');
  const [copilotLoading, setCopilotLoading] = useState(false);
  const chatEndRef = useRef(null);
  
  // Action state
  const [proposingAction, setProposingAction] = useState(false);
  const [selectedActionType, setSelectedActionType] = useState('');

  useEffect(() => {
    loadIncident();
  }, [id]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [copilotMessages]);

  const loadIncident = async () => {
    try {
      setLoading(true);
      const response = await incidentsAPI.getOne(id);
      setIncident(response.data);
    } catch (error) {
      console.error('Failed to load incident:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefreshRCA = async () => {
    try {
      setRefreshingRCA(true);
      await incidentsAPI.refreshRCA(id);
      await loadIncident();
    } catch (error) {
      console.error('Failed to refresh RCA:', error);
    } finally {
      setRefreshingRCA(false);
    }
  };

  const handleRefreshCorrelation = async () => {
    try {
      setRefreshingCorrelation(true);
      await incidentsAPI.refreshCorrelation(id);
      await loadIncident();
    } catch (error) {
      console.error('Failed to refresh correlation:', error);
    } finally {
      setRefreshingCorrelation(false);
    }
  };

  const handleCopilotSend = async () => {
    if (!copilotInput.trim() || copilotLoading) return;
    
    const userMessage = copilotInput.trim();
    setCopilotInput('');
    setCopilotMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setCopilotLoading(true);
    
    try {
      const response = await copilotAPI.chat(id, userMessage);
      setCopilotMessages(prev => [...prev, { 
        role: 'assistant', 
        content: response.data.response,
        confidence: response.data.confidence,
        suggested_actions: response.data.suggested_actions
      }]);
    } catch (error) {
      setCopilotMessages(prev => [...prev, { 
        role: 'assistant', 
        content: 'Sorry, I encountered an error processing your request.',
        error: true
      }]);
    } finally {
      setCopilotLoading(false);
    }
  };

  const handleProposeAction = async (actionType, targetRef, hypothesisId = null) => {
    try {
      setProposingAction(true);
      await actionsAPI.propose({
        incident_id: id,
        hypothesis_id: hypothesisId,
        action_type: actionType,
        target_ref: targetRef
      });
      await loadIncident();
    } catch (error) {
      console.error('Failed to propose action:', error);
    } finally {
      setProposingAction(false);
      setSelectedActionType('');
    }
  };

  const handleApproveAction = async (actionId) => {
    try {
      await actionsAPI.approve(actionId);
      await loadIncident();
    } catch (error) {
      console.error('Failed to approve action:', error);
    }
  };

  const handleExecuteAction = async (actionId) => {
    try {
      await actionsAPI.execute(actionId);
      await loadIncident();
    } catch (error) {
      console.error('Failed to execute action:', error);
    }
  };

  const handleVerifyAction = async (actionId) => {
    try {
      await actionsAPI.verify(actionId);
      await loadIncident();
    } catch (error) {
      console.error('Failed to verify action:', error);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="incident-detail-loading">
        <Spinner size={32} className="animate-spin text-slate-400" />
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="text-center py-12">
        <Warning size={48} className="mx-auto mb-4 text-slate-300" />
        <h3 className="text-lg font-semibold text-slate-700">Incident not found</h3>
        <Link to="/incidents" className="text-rose-600 hover:text-rose-700 mt-2 inline-block">
          Back to incidents
        </Link>
      </div>
    );
  }

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'hypotheses', label: 'RCA Hypotheses' },
    { id: 'actions', label: 'Actions' },
    { id: 'timeline', label: 'Timeline' },
  ];

  return (
    <div className="space-y-6" data-testid="incident-detail-page">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <Link to="/incidents" className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-700 text-sm mb-2">
            <ArrowLeft size={16} />
            Back to Incidents
          </Link>
          
          <div className="flex items-center gap-3 mb-2">
            <span className={`incident-severity-badge ${getSeverityColor(incident.severity)}`}>
              {incident.severity}
            </span>
            <span className={`incident-severity-badge ${getStatusColor(incident.status)}`}>
              {capitalize(incident.status)}
            </span>
            <span className="text-xs text-slate-400 font-mono">{incident.id}</span>
          </div>
          
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
            {incident.title}
          </h1>
          
          <p className="text-slate-500 mt-2">{incident.summary}</p>
        </div>
        
        <button
          onClick={() => setCopilotOpen(true)}
          className="btn-primary flex items-center gap-2"
          data-testid="open-copilot-button"
        >
          <ChatCircle size={18} />
          AI Copilot
        </button>
      </div>

      {/* Quick Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="panel">
          <div className="flex items-center gap-2 mb-1">
            <Lightning size={16} className="text-rose-600" />
            <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Service</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">{incident.service?.name || incident.service_id}</p>
          <p className="text-xs text-slate-500">{incident.service?.criticality_tier?.replace('_', ' ').toUpperCase()}</p>
        </div>
        
        <div className="panel">
          <div className="flex items-center gap-2 mb-1">
            <Clock size={16} className="text-slate-600" />
            <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Started</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">{timeAgo(incident.started_at)}</p>
          <p className="text-xs text-slate-500">{formatDateFull(incident.started_at)}</p>
        </div>
        
        <div className="panel">
          <div className="flex items-center gap-2 mb-1">
            <GitBranch size={16} className="text-blue-600" />
            <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Blast Radius</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">{incident.blast_radius_score.toFixed(0)}</p>
          <p className="text-xs text-slate-500">Impact score</p>
        </div>
        
        <div className="panel">
          <div className="flex items-center gap-2 mb-1">
            <Shield size={16} className="text-amber-600" />
            <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Capability</span>
          </div>
          <p className="text-sm font-semibold text-slate-900">{capitalize(incident.business_capability)}</p>
          <p className="text-xs text-slate-500">{incident.customer_impact_level}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="tabs-list">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`tab-trigger ${activeTab === tab.id ? 'tab-trigger-active' : ''}`}
            data-testid={`tab-${tab.id}`}
          >
            {tab.label}
            {tab.id === 'hypotheses' && incident.hypotheses?.length > 0 && (
              <span className="ml-2 bg-slate-200 px-1.5 py-0.5 text-xs rounded">{incident.hypotheses.length}</span>
            )}
            {tab.id === 'actions' && incident.actions?.length > 0 && (
              <span className="ml-2 bg-slate-200 px-1.5 py-0.5 text-xs rounded">{incident.actions.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="panel min-h-[400px]">
        {activeTab === 'overview' && (
          <div className="space-y-6" data-testid="tab-content-overview">
            {/* Signals */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Signals</h3>
                <button
                  onClick={handleRefreshCorrelation}
                  disabled={refreshingCorrelation}
                  className="btn-secondary text-xs py-1 px-2 flex items-center gap-1"
                  data-testid="refresh-correlation-button"
                >
                  <ArrowsClockwise size={14} className={refreshingCorrelation ? 'animate-spin' : ''} />
                  Refresh
                </button>
              </div>
              
              {incident.signals?.length > 0 ? (
                <div className="space-y-2">
                  {incident.signals.map(signal => (
                    <div key={signal.id} className="evidence-block">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-1.5 py-0.5 text-xs ${getSeverityColor(signal.severity)}`}>
                          {signal.severity}
                        </span>
                        <span className="text-slate-600 font-medium">{signal.signal_type}</span>
                      </div>
                      {signal.metric_name && (
                        <p className="text-slate-800">
                          {signal.metric_name}: <span className="font-bold">{signal.metric_value}</span>
                        </p>
                      )}
                      <p className="text-slate-500 text-xs mt-1">{timeAgo(signal.observed_at)}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-slate-500 text-sm">No signals recorded</p>
              )}
            </div>

            {/* Service Info */}
            {incident.service && (
              <div>
                <h3 className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500 mb-3">Service Details</h3>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <span className="text-slate-500">Type:</span>
                    <span className="ml-2 text-slate-900">{capitalize(incident.service.service_type)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Owner:</span>
                    <span className="ml-2 text-slate-900">{incident.service.owner_group}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Data Classification:</span>
                    <span className="ml-2 text-slate-900">{capitalize(incident.service.data_classification)}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Environment:</span>
                    <span className="ml-2 text-slate-900">{incident.service.environment}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'hypotheses' && (
          <div className="space-y-4" data-testid="tab-content-hypotheses">
            <div className="flex items-center justify-between">
              <h3 className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Root Cause Hypotheses</h3>
              <button
                onClick={handleRefreshRCA}
                disabled={refreshingRCA}
                className="btn-secondary text-xs py-1 px-2 flex items-center gap-1"
                data-testid="refresh-rca-button"
              >
                <ArrowsClockwise size={14} className={refreshingRCA ? 'animate-spin' : ''} />
                Regenerate RCA
              </button>
            </div>
            
            {incident.hypotheses?.length > 0 ? (
              <div className="space-y-3">
                {incident.hypotheses.map((hypothesis, index) => (
                  <div 
                    key={hypothesis.id} 
                    className={`border p-4 ${index === 0 ? 'border-rose-300 bg-rose-50' : 'border-slate-200'}`}
                    data-testid={`hypothesis-${hypothesis.id}`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="w-6 h-6 flex items-center justify-center bg-slate-900 text-white text-xs font-bold">
                            {hypothesis.rank_order}
                          </span>
                          <h4 className="font-semibold text-slate-900">{hypothesis.cause_title}</h4>
                        </div>
                        <p className="text-sm text-slate-600 mb-3">{hypothesis.cause_description}</p>
                        
                        <div className="flex items-center gap-4 text-xs">
                          <span className="text-slate-500">
                            Confidence: <span className="font-bold text-slate-900">{(hypothesis.confidence * 100).toFixed(0)}%</span>
                          </span>
                          {hypothesis.recommended_action_type && (
                            <span className="text-rose-600">
                              Recommended: <span className="font-bold">{capitalize(hypothesis.recommended_action_type)}</span>
                            </span>
                          )}
                        </div>
                      </div>
                      
                      {hypothesis.recommended_action_type && (
                        <button
                          onClick={() => handleProposeAction(
                            hypothesis.recommended_action_type,
                            incident.service_id,
                            hypothesis.id
                          )}
                          disabled={proposingAction}
                          className="btn-primary text-xs py-1.5 px-3"
                          data-testid={`propose-action-${hypothesis.id}`}
                        >
                          Propose Action
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <FileText size={40} className="mx-auto mb-2 text-slate-300" />
                <p className="text-slate-500">No hypotheses generated yet</p>
                <button
                  onClick={handleRefreshRCA}
                  className="btn-primary mt-4"
                  data-testid="generate-rca-button"
                >
                  Generate RCA
                </button>
              </div>
            )}
          </div>
        )}

        {activeTab === 'actions' && (
          <div className="space-y-4" data-testid="tab-content-actions">
            <h3 className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Action Proposals</h3>
            
            {incident.actions?.length > 0 ? (
              <div className="space-y-3">
                {incident.actions.map(action => (
                  <div key={action.id} className="border border-slate-200 p-4" data-testid={`action-${action.id}`}>
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-2">
                          <span className={`px-2 py-0.5 text-xs font-bold ${getActionStatusColor(action.status)}`}>
                            {capitalize(action.status)}
                          </span>
                          <span className="font-semibold text-slate-900">{capitalize(action.action_type)}</span>
                        </div>
                        
                        <p className="text-sm text-slate-600 mb-2">Target: {action.target_ref}</p>
                        
                        {action.policy_decision && (
                          <div className={`text-xs px-2 py-1 inline-block ${getPolicyDecisionColor(action.policy_decision)}`}>
                            Policy: {capitalize(action.policy_decision)} - {action.policy_reason}
                          </div>
                        )}
                        
                        {action.approver_role_required && action.status === 'pending' && (
                          <p className="text-xs text-amber-600 mt-2">
                            Requires approval from: {capitalize(action.approver_role_required)}
                          </p>
                        )}
                      </div>
                      
                      <div className="flex gap-2">
                        {action.status === 'pending' && hasRole(['incident_commander', 'risk_reviewer']) && (
                          <button
                            onClick={() => handleApproveAction(action.id)}
                            className="btn-primary text-xs py-1.5 px-3"
                            data-testid={`approve-action-${action.id}`}
                          >
                            Approve
                          </button>
                        )}
                        
                        {action.status === 'approved' && hasRole(['platform_engineer', 'incident_commander']) && (
                          <button
                            onClick={() => handleExecuteAction(action.id)}
                            className="btn-primary text-xs py-1.5 px-3 flex items-center gap-1"
                            data-testid={`execute-action-${action.id}`}
                          >
                            <Play size={14} />
                            Execute
                          </button>
                        )}
                        
                        {action.status === 'succeeded' && (
                          <button
                            onClick={() => handleVerifyAction(action.id)}
                            className="btn-secondary text-xs py-1.5 px-3"
                            data-testid={`verify-action-${action.id}`}
                          >
                            Verify
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8">
                <Shield size={40} className="mx-auto mb-2 text-slate-300" />
                <p className="text-slate-500">No actions proposed yet</p>
                <p className="text-xs text-slate-400 mt-1">Go to Hypotheses tab to propose actions</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'timeline' && (
          <div className="space-y-4" data-testid="tab-content-timeline">
            <h3 className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Incident Timeline</h3>
            
            <div className="space-y-0">
              <div className="timeline-item">
                <div className="timeline-dot timeline-dot-active"></div>
                <div>
                  <p className="text-sm font-medium text-slate-900">Incident Created</p>
                  <p className="text-xs text-slate-500">{formatDateFull(incident.started_at)}</p>
                  <p className="text-sm text-slate-600 mt-1">Detected by {incident.detected_by}</p>
                </div>
              </div>
              
              {incident.signals?.map(signal => (
                <div key={signal.id} className="timeline-item">
                  <div className="timeline-dot"></div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">Signal: {signal.signal_type}</p>
                    <p className="text-xs text-slate-500">{formatDateFull(signal.observed_at)}</p>
                    {signal.metric_name && (
                      <p className="text-sm text-slate-600 mt-1">
                        {signal.metric_name}: {signal.metric_value}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              
              {incident.resolved_at && (
                <div className="timeline-item">
                  <div className="timeline-dot bg-emerald-500"></div>
                  <div>
                    <p className="text-sm font-medium text-slate-900">Incident Resolved</p>
                    <p className="text-xs text-slate-500">{formatDateFull(incident.resolved_at)}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Copilot Panel */}
      {copilotOpen && (
        <div className="fixed inset-0 z-50 flex" data-testid="copilot-panel">
          <div className="flex-1 bg-black/30" onClick={() => setCopilotOpen(false)}></div>
          <div className="w-full max-w-md bg-white border-l border-slate-200 flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <Robot size={24} className="text-rose-600" weight="fill" />
                <span className="font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>AI Copilot</span>
              </div>
              <button onClick={() => setCopilotOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>
            
            {/* Context Banner */}
            <div className="bg-slate-50 border-b border-slate-200 p-3 text-xs">
              <p className="text-slate-500">Context: <span className="font-medium text-slate-700">{incident.title}</span></p>
            </div>
            
            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {copilotMessages.length === 0 && (
                <div className="text-center py-8">
                  <Robot size={40} className="mx-auto mb-3 text-slate-300" />
                  <p className="text-slate-500 text-sm">Ask me about this incident</p>
                  <div className="mt-4 space-y-2">
                    {['What is the root cause?', 'What actions should I take?', 'Explain the blast radius'].map(prompt => (
                      <button
                        key={prompt}
                        onClick={() => {
                          setCopilotInput(prompt);
                        }}
                        className="block w-full text-left text-sm px-3 py-2 border border-slate-200 hover:bg-slate-50 transition-colors"
                        data-testid={`suggested-prompt-${prompt.slice(0, 10)}`}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {copilotMessages.map((msg, index) => (
                <div 
                  key={index} 
                  className={msg.role === 'user' ? 'copilot-user-message' : 'copilot-message'}
                >
                  <div className="flex items-center gap-2 mb-2">
                    {msg.role === 'user' ? (
                      <User size={16} className="text-slate-600" />
                    ) : (
                      <Robot size={16} className="text-rose-600" />
                    )}
                    <span className="text-xs font-bold text-slate-500 uppercase">
                      {msg.role === 'user' ? 'You' : 'Copilot'}
                    </span>
                    {msg.confidence && (
                      <span className="text-xs text-slate-400">
                        {(msg.confidence * 100).toFixed(0)}% confidence
                      </span>
                    )}
                  </div>
                  <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                  
                  {msg.suggested_actions?.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200">
                      <p className="text-xs font-bold text-slate-500 uppercase mb-2">Suggested Actions</p>
                      {msg.suggested_actions.map((action, i) => (
                        <button
                          key={i}
                          onClick={() => handleProposeAction(action.action_type, incident.service_id)}
                          className="block w-full text-left text-xs px-2 py-1.5 bg-rose-50 text-rose-700 hover:bg-rose-100 mb-1"
                        >
                          {capitalize(action.action_type)} - {(action.confidence * 100).toFixed(0)}% confidence
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
              
              {copilotLoading && (
                <div className="copilot-message">
                  <div className="flex items-center gap-2">
                    <Spinner size={16} className="animate-spin text-rose-600" />
                    <span className="text-sm text-slate-500">Analyzing...</span>
                  </div>
                </div>
              )}
              
              <div ref={chatEndRef}></div>
            </div>
            
            {/* Input */}
            <div className="p-4 border-t border-slate-200">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={copilotInput}
                  onChange={(e) => setCopilotInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleCopilotSend()}
                  placeholder="Ask about this incident..."
                  className="input-field flex-1"
                  disabled={copilotLoading}
                  data-testid="copilot-input"
                />
                <button
                  onClick={handleCopilotSend}
                  disabled={!copilotInput.trim() || copilotLoading}
                  className="btn-primary px-3"
                  data-testid="copilot-send-button"
                >
                  <PaperPlaneTilt size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
