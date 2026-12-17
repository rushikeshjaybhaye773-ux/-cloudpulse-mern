import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Plus,
  RefreshCw,
  Server,
  XCircle,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { SkeletonCard, SkeletonTable } from '../components/Skeleton';

export const DashboardPage = () => {
  const { showToast } = useToast();
  const [stats, setStats] = useState(null);
  const [recentIncidents, setRecentIncidents] = useState([]);
  const [responseSeries, setResponseSeries] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const [statsRes, rtRes] = await Promise.all([
        apiClient.get('/dashboard/stats'),
        apiClient.get('/analytics/response-time?limit=25'),
      ]);
      setStats(statsRes.data.stats);
      setRecentIncidents(statsRes.data.recentIncidents || []);
      setResponseSeries(
        (rtRes.data.series || []).map((pt) => ({
          ...pt,
          timeLabel: new Date(pt.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        }))
      );
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load dashboard data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const availabilityData = stats
    ? [
        { name: 'Operational', value: stats.operationalServices, color: '#10b981' },
        { name: 'Degraded', value: stats.degradedServices, color: '#f59e0b' },
        { name: 'Unavailable', value: stats.unavailableServices, color: '#ef4444' },
        { name: 'Unknown', value: stats.unknownServices, color: '#94a3b8' },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Operations Dashboard</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Live service availability, response latency, and active incidents.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadDashboard}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/services/new"
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <Plus className="h-4 w-4" />
            Add Service
          </Link>
        </div>
      </div>

      {loading && !stats ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
            {Array.from({ length: 7 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
          <SkeletonTable rows={4} />
        </>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7 gap-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>Total Services</span>
                <Server className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.totalServices ?? 0}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-emerald-600 dark:text-emerald-400 text-xs font-medium">
                <span>Operational</span>
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-emerald-600 dark:text-emerald-400">
                {stats?.operationalServices ?? 0}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 text-xs font-medium">
                <span>Degraded</span>
                <AlertCircle className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-amber-600 dark:text-amber-400">
                {stats?.degradedServices ?? 0}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-red-600 dark:text-red-400 text-xs font-medium">
                <span>Unavailable</span>
                <XCircle className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold text-red-600 dark:text-red-400">
                {stats?.unavailableServices ?? 0}
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 text-xs font-medium">
                <span>Active Incidents</span>
                <AlertTriangle className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.activeIncidents ?? 0}</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 text-xs font-medium">
                <span>Avg Response</span>
                <Clock className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.avgResponseTime ?? 0} ms</p>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              <div className="flex items-center justify-between text-blue-600 dark:text-blue-400 text-xs font-medium">
                <span>Uptime</span>
                <Activity className="h-4 w-4" />
              </div>
              <p className="mt-2 text-2xl font-bold">{stats?.uptimePercentage ?? 0}%</p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Response Time History (ms)
              </h2>
              {responseSeries.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                  No health check data recorded yet. Add a service and run a check.
                </div>
              ) : (
                <div className="h-64 mt-4">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={responseSeries}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                      <XAxis dataKey="timeLabel" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} unit=" ms" />
                      <Tooltip />
                      <Area
                        type="monotone"
                        dataKey="responseTime"
                        name="Response Time (ms)"
                        stroke="#2563eb"
                        fill="#3b82f6"
                        fillOpacity={0.18}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Service Availability
              </h2>
              {availabilityData.length === 0 ? (
                <div className="h-64 flex items-center justify-center text-sm text-slate-500 dark:text-slate-400">
                  No services configured yet.
                </div>
              ) : (
                <div className="h-64 mt-4 flex flex-col items-center">
                  <ResponsiveContainer width="100%" height="80%">
                    <PieChart>
                      <Pie
                        data={availabilityData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={50}
                        outerRadius={75}
                        paddingAngle={3}
                      >
                        {availabilityData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap justify-center gap-3 text-xs">
                    {availabilityData.map((d) => (
                      <span key={d.name} className="flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: d.color }} />
                        {d.name} ({d.value})
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Recent Incidents */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">Recent Incidents</h2>
              <Link to="/incidents" className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline">
                View all
              </Link>
            </div>
            {recentIncidents.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
                No incidents recorded.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentIncidents.map((inc) => (
                  <div key={inc._id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <Link
                        to={`/incidents/${inc._id}`}
                        className="font-medium text-sm text-slate-900 dark:text-white hover:text-blue-600"
                      >
                        {inc.title}
                      </Link>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {inc.serviceId?.name || 'Service'} • Started {new Date(inc.startedAt).toLocaleString()}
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
        </>
      )}
    </div>
  );
};
