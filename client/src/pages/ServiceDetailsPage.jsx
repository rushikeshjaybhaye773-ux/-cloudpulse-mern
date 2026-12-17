import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Edit2, Play } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import { IncidentStatusBadge, ServiceStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { SkeletonTable } from '../components/Skeleton';

export const ServiceDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [service, setService] = useState(null);
  const [stats, setStats] = useState(null);
  const [history, setHistory] = useState([]);
  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [svcRes, histRes] = await Promise.all([
        apiClient.get(`/services/${id}`),
        apiClient.get(`/services/${id}/history?limit=40`),
      ]);
      setService(svcRes.data.service);
      setStats(svcRes.data.stats);
      setIncidents(svcRes.data.incidents || []);
      setHistory(histRes.data.history || []);
    } catch (err) {
      showToast(err.response?.data?.message || 'Service not found', 'error');
      navigate('/services');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const handleCheckNow = async () => {
    setChecking(true);
    try {
      const res = await apiClient.post(`/services/${id}/check`);
      showToast(`Check completed: ${res.data.healthCheck.status}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err.response?.data?.message || 'Health check failed', 'error');
    } finally {
      setChecking(false);
    }
  };

  if (loading || !service) {
    return <SkeletonTable rows={6} />;
  }

  const chartData = [...history].reverse().map((h) => ({
    time: new Date(h.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    responseTime: h.responseTime,
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link
            to="/services"
            className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            All Services
          </Link>
          <div className="mt-2 flex items-center gap-3">
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{service.name}</h1>
            <ServiceStatusBadge status={service.status} />
          </div>
          <p className="mt-1 text-sm font-mono text-slate-500 dark:text-slate-400">{service.url}</p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCheckNow}
            disabled={checking}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            <Play className="h-4 w-4" />
            {checking ? 'Checking...' : 'Check Now'}
          </button>
          <Link
            to={`/services/${id}/edit`}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Edit2 className="h-4 w-4" />
            Edit
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Uptime</p>
          <p className="mt-1 text-xl font-bold">
            {stats?.uptimePercentage !== null && stats?.uptimePercentage !== undefined
              ? `${stats.uptimePercentage}%`
              : 'N/A'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Last Response Time</p>
          <p className="mt-1 text-xl font-bold">
            {service.lastResponseTime !== null ? `${service.lastResponseTime} ms` : '—'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Check Interval</p>
          <p className="mt-1 text-xl font-bold">Every {service.checkInterval} min</p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Checks</p>
          <p className="mt-1 text-xl font-bold">{stats?.totalChecks ?? 0}</p>
        </div>
      </div>

      {/* Response Time Chart */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold">Response Time Trend</h2>
        {chartData.length === 0 ? (
          <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
            No checks recorded yet. Click &ldquo;Check Now&rdquo; to run an immediate health check.
          </p>
        ) : (
          <div className="h-64 mt-4">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                <XAxis dataKey="time" tick={{ fontSize: 12 }} />
                <YAxis tick={{ fontSize: 12 }} unit=" ms" />
                <Tooltip />
                <Line type="monotone" dataKey="responseTime" stroke="#2563eb" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Related Incidents */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold mb-3">Related Incidents</h2>
        {incidents.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No incidents recorded for this service.</p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {incidents.map((inc) => (
              <div key={inc._id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <Link to={`/incidents/${inc._id}`} className="text-sm font-medium hover:text-blue-600">
                    {inc.title}
                  </Link>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Started {new Date(inc.startedAt).toLocaleString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <SeverityBadge severity={inc.severity} />
                  <IncidentStatusBadge status={inc.status} />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Check History Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold mb-3">Recent Health Checks</h2>
        {history.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">No check history yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Checked At</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2 pr-4">HTTP Code</th>
                  <th className="py-2 pr-4">Response Time</th>
                  <th className="py-2">Error</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {history.slice(0, 20).map((chk) => (
                  <tr key={chk._id}>
                    <td className="py-2 pr-4 text-xs text-slate-500">
                      {new Date(chk.checkedAt).toLocaleString()}
                    </td>
                    <td className="py-2 pr-4">
                      <ServiceStatusBadge status={chk.status} />
                    </td>
                    <td className="py-2 pr-4 font-mono">{chk.statusCode ?? '—'}</td>
                    <td className="py-2 pr-4 font-mono">{chk.responseTime} ms</td>
                    <td className="py-2 text-xs text-red-600 dark:text-red-400">{chk.errorMessage || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
