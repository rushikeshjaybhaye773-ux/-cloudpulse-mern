import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit2, Play, Plus, Power, Search, Server, Trash2 } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import { ServiceStatusBadge } from '../components/StatusBadge';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { SkeletonTable } from '../components/Skeleton';

export const ServicesPage = () => {
  const { showToast } = useToast();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [checkingId, setCheckingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const fetchServices = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search.trim()) params.search = search.trim();
      if (statusFilter !== 'ALL') params.status = statusFilter;
      const res = await apiClient.get('/services', { params });
      setServices(res.data.services || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load services', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchServices();
  };

  const handleRunCheck = async (service) => {
    setCheckingId(service._id);
    try {
      const res = await apiClient.post(`/services/${service._id}/check`);
      setServices((prev) => prev.map((s) => (s._id === service._id ? res.data.service : s)));
      showToast(`${service.name}: ${res.data.healthCheck.status} (${res.data.healthCheck.responseTime} ms)`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Health check failed', 'error');
    } finally {
      setCheckingId(null);
    }
  };

  const handleToggleEnabled = async (service) => {
    try {
      const res = await apiClient.put(`/services/${service._id}`, { enabled: !service.enabled });
      setServices((prev) => prev.map((s) => (s._id === service._id ? res.data.service : s)));
      showToast(`Monitoring ${res.data.service.enabled ? 'enabled' : 'paused'} for ${service.name}`, 'info');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update service', 'error');
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await apiClient.delete(`/services/${deleteTarget._id}`);
      setServices((prev) => prev.filter((s) => s._id !== deleteTarget._id));
      showToast(`Deleted ${deleteTarget.name}`, 'success');
      setDeleteTarget(null);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete service', 'error');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Monitored Services</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage HTTP endpoints, check intervals, and run on-demand health checks.
          </p>
        </div>
        <Link
          to="/services/new"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" />
          Add Service
        </Link>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by service name or URL..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Search
          </button>
        </form>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="ALL">All Statuses</option>
          <option value="UP">Operational (UP)</option>
          <option value="DEGRADED">Degraded</option>
          <option value="DOWN">Unavailable (DOWN)</option>
          <option value="UNKNOWN">Unknown</option>
        </select>
      </div>

      {loading ? (
        <SkeletonTable rows={5} />
      ) : services.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
          <Server className="h-10 w-10 mx-auto text-slate-400" />
          <h2 className="mt-3 text-base font-semibold text-slate-900 dark:text-white">No services found</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Add your first website or API endpoint to begin automated monitoring.
          </p>
          <Link
            to="/services/new"
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-4 py-3 font-medium">Service</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium">Interval</th>
                <th className="px-4 py-3 font-medium">Latency</th>
                <th className="px-4 py-3 font-medium">Last Checked</th>
                <th className="px-4 py-3 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {services.map((svc) => (
                <tr key={svc._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3">
                    <Link
                      to={`/services/${svc._id}`}
                      className="font-medium text-slate-900 dark:text-white hover:text-blue-600"
                    >
                      {svc.name}
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400 font-mono truncate max-w-xs">
                      {svc.url}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <ServiceStatusBadge status={svc.status} />
                      {!svc.enabled && (
                        <span className="text-xs px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                          Paused
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-slate-600 dark:text-slate-300">{svc.checkInterval}m</td>
                  <td className="px-4 py-3 font-mono text-slate-600 dark:text-slate-300">
                    {svc.lastResponseTime !== null && svc.lastResponseTime !== undefined
                      ? `${svc.lastResponseTime} ms`
                      : '—'}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
                    {svc.lastCheckedAt ? new Date(svc.lastCheckedAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => handleRunCheck(svc)}
                        disabled={checkingId === svc._id}
                        title="Run health check now"
                        aria-label={`Check ${svc.name} now`}
                        className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                      >
                        <Play className={`h-4 w-4 ${checkingId === svc._id ? 'animate-pulse text-blue-600' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleEnabled(svc)}
                        title={svc.enabled ? 'Pause monitoring' : 'Enable monitoring'}
                        aria-label={svc.enabled ? `Pause ${svc.name}` : `Enable ${svc.name}`}
                        className={`p-1.5 rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 ${
                          svc.enabled ? 'text-emerald-600' : 'text-slate-400'
                        }`}
                      >
                        <Power className="h-4 w-4" />
                      </button>
                      <Link
                        to={`/services/${svc._id}/edit`}
                        title="Edit service"
                        aria-label={`Edit ${svc.name}`}
                        className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Edit2 className="h-4 w-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(svc)}
                        title="Delete service"
                        aria-label={`Delete ${svc.name}`}
                        className="p-1.5 rounded-md text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Service"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All health check history and incidents for this service will be permanently removed.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
};
