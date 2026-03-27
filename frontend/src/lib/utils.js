import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDateFull(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function timeAgo(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);

  if (seconds < 60) return `${seconds}s ago`;
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

export function getSeverityColor(severity) {
  const colors = {
    critical: 'bg-rose-900 text-white',
    high: 'bg-amber-600 text-white',
    medium: 'bg-amber-500 text-white',
    low: 'bg-slate-500 text-white',
  };
  return colors[severity] || colors.medium;
}

export function getSeverityBorderColor(severity) {
  const colors = {
    critical: 'border-rose-900',
    high: 'border-amber-600',
    medium: 'border-amber-500',
    low: 'border-slate-500',
  };
  return colors[severity] || colors.medium;
}

export function getStatusColor(status) {
  const colors = {
    open: 'bg-rose-100 text-rose-800',
    investigating: 'bg-amber-100 text-amber-800',
    mitigating: 'bg-blue-100 text-blue-800',
    resolved: 'bg-emerald-100 text-emerald-800',
    closed: 'bg-slate-100 text-slate-800',
  };
  return colors[status] || colors.open;
}

export function getActionStatusColor(status) {
  const colors = {
    pending: 'bg-amber-100 text-amber-800',
    approved: 'bg-blue-100 text-blue-800',
    rejected: 'bg-rose-100 text-rose-800',
    running: 'bg-purple-100 text-purple-800',
    succeeded: 'bg-emerald-100 text-emerald-800',
    partially_succeeded: 'bg-amber-100 text-amber-800',
    failed: 'bg-rose-100 text-rose-800',
    blocked: 'bg-slate-100 text-slate-800',
  };
  return colors[status] || colors.pending;
}

export function getTierColor(tier) {
  const colors = {
    tier_0: 'bg-rose-600 text-white',
    tier_1: 'bg-amber-600 text-white',
    tier_2: 'bg-slate-600 text-white',
  };
  return colors[tier] || colors.tier_2;
}

export function getPolicyDecisionColor(decision) {
  const colors = {
    allowed: 'text-emerald-700 bg-emerald-50',
    blocked: 'text-rose-700 bg-rose-50',
    requires_approval: 'text-amber-700 bg-amber-50',
    requires_elevated_approval: 'text-purple-700 bg-purple-50',
  };
  return colors[decision] || colors.requires_approval;
}

export function truncate(str, length = 50) {
  if (!str) return '';
  return str.length > length ? str.substring(0, length) + '...' : str;
}

export function capitalize(str) {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).replace(/_/g, ' ');
}
