import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Warning, 
  FunnelSimple,
  ArrowRight,
  Spinner,
  Plus,
  MagnifyingGlass
} from '@phosphor-icons/react';
import { incidentsAPI } from '../lib/api';
import { getSeverityColor, getStatusColor, timeAgo, capitalize } from '../lib/utils';

export default function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: '',
    severity: '',
    search: '',
  });

  useEffect(() => {
    loadIncidents();
  }, [filters.status, filters.severity]);

  const loadIncidents = async () => {
    try {
      setLoading(true);
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.severity) params.severity = filters.severity;
      
      const response = await incidentsAPI.getAll(params);
      setIncidents(response.data);
    } catch (error) {
      console.error('Failed to load incidents:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredIncidents = incidents.filter(incident => {
    if (filters.search) {
      const search = filters.search.toLowerCase();
      return (
        incident.title.toLowerCase().includes(search) ||
        incident.service_id.toLowerCase().includes(search) ||
        incident.business_capability.toLowerCase().includes(search)
      );
    }
    return true;
  });

  const statusOptions = ['', 'open', 'investigating', 'mitigating', 'resolved', 'closed'];
  const severityOptions = ['', 'critical', 'high', 'medium', 'low'];

  return (
    <div className="space-y-6" data-testid="incidents-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
            Incidents
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Active and historical incident tracking
          </p>
        </div>
        
        <Link to="/incidents/new" className="btn-primary flex items-center gap-2" data-testid="create-incident-button">
          <Plus size={16} />
          Report Incident
        </Link>
      </div>

      {/* Filters */}
      <div className="panel" data-testid="incidents-filters">
        <div className="flex flex-wrap gap-4 items-center">
          <div className="flex items-center gap-2">
            <FunnelSimple size={18} className="text-slate-400" />
            <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Filters</span>
          </div>
          
          <div className="flex-1 min-w-[200px] max-w-md relative">
            <MagnifyingGlass size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search incidents..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="input-field pl-9"
              data-testid="incidents-search-input"
            />
          </div>
          
          <select
            value={filters.status}
            onChange={(e) => setFilters(prev => ({ ...prev, status: e.target.value }))}
            className="input-field w-auto"
            data-testid="incidents-status-filter"
          >
            <option value="">All Statuses</option>
            {statusOptions.slice(1).map(status => (
              <option key={status} value={status}>{capitalize(status)}</option>
            ))}
          </select>
          
          <select
            value={filters.severity}
            onChange={(e) => setFilters(prev => ({ ...prev, severity: e.target.value }))}
            className="input-field w-auto"
            data-testid="incidents-severity-filter"
          >
            <option value="">All Severities</option>
            {severityOptions.slice(1).map(severity => (
              <option key={severity} value={severity}>{capitalize(severity)}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Incidents List */}
      {loading ? (
        <div className="flex items-center justify-center h-64" data-testid="incidents-loading">
          <Spinner size={32} className="animate-spin text-slate-400" />
        </div>
      ) : filteredIncidents.length === 0 ? (
        <div className="panel text-center py-12" data-testid="no-incidents">
          <Warning size={48} className="mx-auto mb-4 text-slate-300" />
          <h3 className="text-lg font-semibold text-slate-700">No incidents found</h3>
          <p className="text-slate-500 text-sm mt-1">
            {filters.search || filters.status || filters.severity 
              ? 'Try adjusting your filters'
              : 'No incidents have been reported yet'}
          </p>
        </div>
      ) : (
        <div className="space-y-2" data-testid="incidents-list">
          {filteredIncidents.map(incident => (
            <Link
              key={incident.id}
              to={`/incidents/${incident.id}`}
              className="incident-card block"
              data-testid={`incident-row-${incident.id}`}
            >
              <div className="flex items-center gap-4">
                {/* Severity Indicator */}
                <div className={`w-1 h-16 ${
                  incident.severity === 'critical' ? 'bg-rose-900' :
                  incident.severity === 'high' ? 'bg-amber-600' :
                  incident.severity === 'medium' ? 'bg-amber-500' :
                  'bg-slate-400'
                }`}></div>
                
                {/* Main Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`incident-severity-badge ${getSeverityColor(incident.severity)}`}>
                      {incident.severity}
                    </span>
                    <span className={`incident-severity-badge ${getStatusColor(incident.status)}`}>
                      {capitalize(incident.status)}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      {incident.id.slice(0, 8)}
                    </span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 truncate">
                    {incident.title}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 truncate">
                    {incident.summary}
                  </p>
                </div>
                
                {/* Meta */}
                <div className="text-right flex-shrink-0">
                  <p className="text-sm font-medium text-slate-700">
                    {incident.business_capability.replace(/_/g, ' ')}
                  </p>
                  <p className="text-xs text-slate-500">
                    {timeAgo(incident.started_at)}
                  </p>
                  {incident.blast_radius_score > 0 && (
                    <p className="text-xs text-rose-600 font-medium mt-1">
                      Blast: {incident.blast_radius_score.toFixed(0)}
                    </p>
                  )}
                </div>
                
                <ArrowRight size={18} className="text-slate-400 flex-shrink-0" />
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* Summary */}
      {!loading && filteredIncidents.length > 0 && (
        <div className="text-sm text-slate-500 text-center">
          Showing {filteredIncidents.length} incident{filteredIncidents.length !== 1 ? 's' : ''}
        </div>
      )}
    </div>
  );
}
