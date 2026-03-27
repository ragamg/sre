import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Warning, 
  Lightning, 
  Clock, 
  CheckCircle,
  ArrowRight,
  Pulse,
  GitBranch,
  Shield,
  Spinner
} from '@phosphor-icons/react';
import { dashboardAPI, incidentsAPI, seedAPI } from '../lib/api';
import { getSeverityColor, getStatusColor, timeAgo, capitalize } from '../lib/utils';

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [statsRes, incidentsRes, activityRes] = await Promise.all([
        dashboardAPI.getStats(),
        incidentsAPI.getAll({ limit: 5 }),
        dashboardAPI.getRecentActivity(10),
      ]);
      
      setStats(statsRes.data);
      setIncidents(incidentsRes.data);
      setRecentActivity(activityRes.data);
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSeedData = async () => {
    try {
      setSeeding(true);
      await seedAPI.seed();
      await loadData();
    } catch (error) {
      console.error('Failed to seed data:', error);
    } finally {
      setSeeding(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="dashboard-loading">
        <Spinner size={32} className="animate-spin text-slate-400" />
      </div>
    );
  }

  const severityStats = stats?.incidents?.by_severity || {};
  const totalActive = stats?.incidents?.total_active || 0;
  const totalResolved = stats?.incidents?.total_resolved || 0;
  const pendingApprovals = stats?.actions?.pending_approvals || 0;
  const recentChanges = stats?.changes?.last_24h || 0;

  return (
    <div className="space-y-6" data-testid="dashboard-page">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
            Control Plane Dashboard
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Real-time operational status and incident overview
          </p>
        </div>
        
        <button
          onClick={handleSeedData}
          disabled={seeding}
          className="btn-secondary flex items-center gap-2"
          data-testid="seed-data-button"
        >
          {seeding ? (
            <>
              <Spinner size={16} className="animate-spin" />
              Seeding...
            </>
          ) : (
            <>
              <Pulse size={16} />
              Seed Demo Data
            </>
          )}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card" data-testid="stat-active-incidents">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-rose-100">
              <Warning size={20} className="text-rose-600" weight="fill" />
            </div>
            <span className="stat-card-label">Active Incidents</span>
          </div>
          <div className="stat-card-value">{totalActive}</div>
        </div>

        <div className="stat-card" data-testid="stat-critical-incidents">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-rose-100">
              <Lightning size={20} className="text-rose-900" weight="fill" />
            </div>
            <span className="stat-card-label">Critical</span>
          </div>
          <div className="stat-card-value">{severityStats.critical || 0}</div>
        </div>

        <div className="stat-card" data-testid="stat-pending-approvals">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-amber-100">
              <Shield size={20} className="text-amber-600" weight="fill" />
            </div>
            <span className="stat-card-label">Pending Approvals</span>
          </div>
          <div className="stat-card-value">{pendingApprovals}</div>
        </div>

        <div className="stat-card" data-testid="stat-recent-changes">
          <div className="flex items-center gap-3 mb-2">
            <div className="p-2 bg-blue-100">
              <GitBranch size={20} className="text-blue-600" weight="fill" />
            </div>
            <span className="stat-card-label">Changes (24h)</span>
          </div>
          <div className="stat-card-value">{recentChanges}</div>
        </div>
      </div>

      {/* Severity Breakdown */}
      <div className="panel" data-testid="severity-breakdown">
        <div className="panel-header">Incidents by Severity</div>
        <div className="flex gap-4">
          {['critical', 'high', 'medium', 'low'].map(severity => (
            <div key={severity} className="flex items-center gap-2">
              <span className={`w-3 h-3 ${getSeverityColor(severity)}`}></span>
              <span className="text-sm text-slate-600 capitalize">{severity}</span>
              <span className="text-sm font-bold text-slate-900">{severityStats[severity] || 0}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Active Incidents */}
        <div className="panel" data-testid="active-incidents-panel">
          <div className="flex items-center justify-between mb-4">
            <span className="panel-header mb-0">Active Incidents</span>
            <Link 
              to="/incidents" 
              className="text-sm text-rose-600 hover:text-rose-700 flex items-center gap-1"
              data-testid="view-all-incidents-link"
            >
              View All <ArrowRight size={14} />
            </Link>
          </div>

          {incidents.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <CheckCircle size={40} className="mx-auto mb-2 text-emerald-500" />
              <p>No active incidents</p>
              <p className="text-sm mt-1">All systems operational</p>
            </div>
          ) : (
            <div className="space-y-2">
              {incidents.map(incident => (
                <Link
                  key={incident.id}
                  to={`/incidents/${incident.id}`}
                  className="incident-card block"
                  data-testid={`incident-card-${incident.id}`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`incident-severity-badge ${getSeverityColor(incident.severity)}`}>
                          {incident.severity}
                        </span>
                        <span className={`incident-severity-badge ${getStatusColor(incident.status)}`}>
                          {capitalize(incident.status)}
                        </span>
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {incident.title}
                      </h3>
                      <p className="text-xs text-slate-500 mt-1">
                        {incident.business_capability} • {timeAgo(incident.started_at)}
                      </p>
                    </div>
                    <ArrowRight size={16} className="text-slate-400 flex-shrink-0 mt-1" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="panel" data-testid="recent-activity-panel">
          <div className="panel-header">Recent Activity</div>
          
          {recentActivity.length === 0 ? (
            <div className="text-center py-8 text-slate-500">
              <Clock size={40} className="mx-auto mb-2" />
              <p>No recent activity</p>
            </div>
          ) : (
            <div className="space-y-3">
              {recentActivity.map(event => (
                <div key={event.id} className="flex items-start gap-3 text-sm" data-testid={`activity-${event.id}`}>
                  <div className="w-2 h-2 mt-2 bg-slate-300 rounded-full flex-shrink-0"></div>
                  <div className="flex-1 min-w-0">
                    <p className="text-slate-700">
                      <span className="font-medium">{capitalize(event.event_type)}</span>
                      {event.related_incident_id && (
                        <span className="text-slate-500"> on incident</span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{timeAgo(event.timestamp)}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Service Health Summary */}
      <div className="panel" data-testid="service-health-panel">
        <div className="panel-header">Service Tier Summary</div>
        <div className="grid grid-cols-3 gap-4">
          {['tier_0', 'tier_1', 'tier_2'].map(tier => (
            <div key={tier} className="border border-slate-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <span className={`px-2 py-0.5 text-xs font-bold uppercase ${
                  tier === 'tier_0' ? 'bg-rose-600 text-white' :
                  tier === 'tier_1' ? 'bg-amber-600 text-white' :
                  'bg-slate-600 text-white'
                }`}>
                  {tier.replace('_', ' ')}
                </span>
              </div>
              <div className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                {stats?.services?.by_tier?.[tier] || 0}
              </div>
              <p className="text-xs text-slate-500">
                {tier === 'tier_0' ? 'Critical Services' :
                 tier === 'tier_1' ? 'High Priority' :
                 'Standard Services'}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
