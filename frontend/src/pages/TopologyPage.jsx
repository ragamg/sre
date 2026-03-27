import React, { useState, useEffect } from 'react';
import { 
  Spinner,
  TreeStructure,
  Warning,
  CheckCircle,
  CaretRight
} from '@phosphor-icons/react';
import { topologyAPI, incidentsAPI } from '../lib/api';
import { getTierColor, capitalize } from '../lib/utils';

export default function TopologyPage() {
  const [topology, setTopology] = useState({ services: [], dependencies: [] });
  const [activeIncidents, setActiveIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedService, setSelectedService] = useState(null);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [topoRes, incidentsRes] = await Promise.all([
        topologyAPI.get(),
        incidentsAPI.getAll({ limit: 100 }),
      ]);
      
      setTopology(topoRes.data);
      setActiveIncidents(incidentsRes.data.filter(i => 
        ['open', 'investigating', 'mitigating'].includes(i.status)
      ));
    } catch (error) {
      console.error('Failed to load topology:', error);
    } finally {
      setLoading(false);
    }
  };

  const getServiceStatus = (serviceId) => {
    const incident = activeIncidents.find(i => i.service_id === serviceId);
    if (incident) {
      return { status: 'degraded', incident };
    }
    return { status: 'healthy', incident: null };
  };

  const getDownstreamServices = (serviceId) => {
    return topology.dependencies
      .filter(d => d.from_service_id === serviceId)
      .map(d => topology.services.find(s => s.id === d.to_service_id))
      .filter(Boolean);
  };

  const getUpstreamServices = (serviceId) => {
    return topology.dependencies
      .filter(d => d.to_service_id === serviceId)
      .map(d => topology.services.find(s => s.id === d.from_service_id))
      .filter(Boolean);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64" data-testid="topology-loading">
        <Spinner size={32} className="animate-spin text-slate-400" />
      </div>
    );
  }

  // Group services by tier
  const servicesByTier = {
    tier_0: topology.services.filter(s => s.criticality_tier === 'tier_0'),
    tier_1: topology.services.filter(s => s.criticality_tier === 'tier_1'),
    tier_2: topology.services.filter(s => s.criticality_tier === 'tier_2'),
  };

  return (
    <div className="space-y-6" data-testid="topology-page">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
          Service Topology
        </h1>
        <p className="text-slate-500 text-sm mt-1">
          Service dependencies and blast radius visualization
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-4 gap-4">
        <div className="panel">
          <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Total Services</span>
          <div className="text-2xl font-bold text-slate-900 mt-1" style={{ fontFamily: 'Chivo' }}>
            {topology.services.length}
          </div>
        </div>
        <div className="panel">
          <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Dependencies</span>
          <div className="text-2xl font-bold text-slate-900 mt-1" style={{ fontFamily: 'Chivo' }}>
            {topology.dependencies.length}
          </div>
        </div>
        <div className="panel">
          <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Degraded</span>
          <div className="text-2xl font-bold text-rose-600 mt-1" style={{ fontFamily: 'Chivo' }}>
            {new Set(activeIncidents.map(i => i.service_id)).size}
          </div>
        </div>
        <div className="panel">
          <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Healthy</span>
          <div className="text-2xl font-bold text-emerald-600 mt-1" style={{ fontFamily: 'Chivo' }}>
            {topology.services.length - new Set(activeIncidents.map(i => i.service_id)).size}
          </div>
        </div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        {/* Service Map */}
        <div className="lg:col-span-2 panel" data-testid="service-map">
          <div className="panel-header">Service Map by Criticality</div>
          
          {Object.entries(servicesByTier).map(([tier, services]) => (
            <div key={tier} className="mb-6 last:mb-0">
              <div className="flex items-center gap-2 mb-3">
                <span className={`px-2 py-0.5 text-xs font-bold uppercase ${getTierColor(tier)}`}>
                  {tier.replace('_', ' ')}
                </span>
                <span className="text-xs text-slate-500">
                  {tier === 'tier_0' ? 'Critical' : tier === 'tier_1' ? 'High Priority' : 'Standard'}
                </span>
              </div>
              
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
                {services.map(service => {
                  const { status, incident } = getServiceStatus(service.id);
                  const isSelected = selectedService?.id === service.id;
                  
                  return (
                    <button
                      key={service.id}
                      onClick={() => setSelectedService(isSelected ? null : service)}
                      className={`topology-node text-left ${
                        status === 'degraded' ? 'topology-node-degraded' : 'topology-node-healthy'
                      } ${isSelected ? 'ring-2 ring-rose-500' : ''}`}
                      data-testid={`service-node-${service.id}`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-semibold text-sm text-slate-900 truncate">
                          {service.name}
                        </span>
                        {status === 'degraded' ? (
                          <Warning size={16} className="text-rose-600 flex-shrink-0" weight="fill" />
                        ) : (
                          <CheckCircle size={16} className="text-emerald-600 flex-shrink-0" weight="fill" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 truncate">{capitalize(service.service_type)}</p>
                      <p className="text-xs text-slate-400 truncate">{service.owner_group}</p>
                      {incident && (
                        <p className="text-xs text-rose-600 mt-1 truncate">
                          {incident.severity.toUpperCase()}: {incident.title.slice(0, 30)}...
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Selected Service Details */}
        <div className="panel" data-testid="service-details">
          <div className="panel-header">Service Details</div>
          
          {selectedService ? (
            <div className="space-y-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900" style={{ fontFamily: 'Chivo' }}>
                  {selectedService.name}
                </h3>
                <div className="flex items-center gap-2 mt-1">
                  <span className={`px-2 py-0.5 text-xs font-bold uppercase ${getTierColor(selectedService.criticality_tier)}`}>
                    {selectedService.criticality_tier.replace('_', ' ')}
                  </span>
                  {getServiceStatus(selectedService.id).status === 'degraded' ? (
                    <span className="px-2 py-0.5 text-xs font-bold uppercase bg-rose-100 text-rose-800">Degraded</span>
                  ) : (
                    <span className="px-2 py-0.5 text-xs font-bold uppercase bg-emerald-100 text-emerald-800">Healthy</span>
                  )}
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <span className="text-xs text-slate-500">Type</span>
                  <p className="font-medium text-slate-900">{capitalize(selectedService.service_type)}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Owner</span>
                  <p className="font-medium text-slate-900">{selectedService.owner_group}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Capability</span>
                  <p className="font-medium text-slate-900">{capitalize(selectedService.business_capability)}</p>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Classification</span>
                  <p className="font-medium text-slate-900">{capitalize(selectedService.data_classification)}</p>
                </div>
              </div>
              
              {/* Upstream */}
              <div>
                <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Depends On</span>
                <div className="mt-2 space-y-1">
                  {getUpstreamServices(selectedService.id).length > 0 ? (
                    getUpstreamServices(selectedService.id).map(s => (
                      <div key={s.id} className="flex items-center gap-2 text-sm">
                        <CaretRight size={14} className="text-slate-400" />
                        <span className="text-slate-700">{s.name}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">No upstream dependencies</p>
                  )}
                </div>
              </div>
              
              {/* Downstream */}
              <div>
                <span className="text-xs tracking-[0.2em] uppercase font-bold text-slate-500">Depended By</span>
                <div className="mt-2 space-y-1">
                  {getDownstreamServices(selectedService.id).length > 0 ? (
                    getDownstreamServices(selectedService.id).map(s => (
                      <div key={s.id} className="flex items-center gap-2 text-sm">
                        <CaretRight size={14} className="text-slate-400" />
                        <span className="text-slate-700">{s.name}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-slate-400">No downstream dependencies</p>
                  )}
                </div>
              </div>
              
              {/* Active Incident */}
              {getServiceStatus(selectedService.id).incident && (
                <div className="border-t border-slate-200 pt-4">
                  <span className="text-xs tracking-[0.2em] uppercase font-bold text-rose-600">Active Incident</span>
                  <div className="mt-2 bg-rose-50 border border-rose-200 p-3">
                    <p className="text-sm font-medium text-rose-900">
                      {getServiceStatus(selectedService.id).incident.title}
                    </p>
                    <p className="text-xs text-rose-700 mt-1">
                      {getServiceStatus(selectedService.id).incident.severity.toUpperCase()} • {capitalize(getServiceStatus(selectedService.id).incident.status)}
                    </p>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-12">
              <TreeStructure size={48} className="mx-auto mb-3 text-slate-300" />
              <p className="text-slate-500">Select a service to view details</p>
            </div>
          )}
        </div>
      </div>

      {/* Dependencies Legend */}
      <div className="panel" data-testid="dependencies-list">
        <div className="panel-header">Dependency Graph</div>
        <div className="grid lg:grid-cols-2 gap-4">
          {topology.dependencies.map(dep => {
            const fromService = topology.services.find(s => s.id === dep.from_service_id);
            const toService = topology.services.find(s => s.id === dep.to_service_id);
            
            if (!fromService || !toService) return null;
            
            return (
              <div key={dep.id} className="flex items-center gap-3 text-sm p-2 border border-slate-100">
                <span className="font-medium text-slate-700">{fromService.name}</span>
                <span className="text-slate-400">→</span>
                <span className="font-medium text-slate-700">{toService.name}</span>
                <span className="text-xs text-slate-400 ml-auto">{dep.dependency_type}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
