import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import { SkeletonTable } from '../components/Skeleton';

export const AnalyticsPage = () => {
  const { showToast } = useToast();
  const [uptimeData, setUptimeData] = useState([]);
  const [overallUptime, setOverallUptime] = useState(0);
  const [responseSeries, setResponseSeries] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      apiClient.get('/analytics/uptime'),
      apiClient.get('/analytics/response-time?limit=50'),
    ])
      .then(([upRes, rtRes]) => {
        setOverallUptime(upRes.data.overallUptime ?? 0);
        setUptimeData(upRes.data.uptimeByService || []);
        setResponseSeries(
          (rtRes.data.series || []).map((p) => ({
            ...p,
            timeLabel: new Date(p.checkedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          }))
        );
      })
      .catch((err) => {
        showToast(err.response?.data?.message || 'Failed to load analytics', 'error');
      })
      .finally(() => setLoading(false));
  }, [showToast]);

  if (loading) {
    return <SkeletonTable rows={6} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Analytics</h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Historical uptime percentages and latency trends across all monitored services.
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-2 text-sm">
          Overall Uptime: <span className="font-bold text-emerald-600 dark:text-emerald-400">{overallUptime}%</span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold">Uptime by Service (%)</h2>
          {uptimeData.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No service data available.</p>
          ) : (
            <div className="h-72 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={uptimeData.map((d) => ({ ...d, uptime: d.uptime ?? 0 }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis domain={[0, 100]} unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Bar dataKey="uptime" name="Uptime (%)" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <h2 className="text-base font-semibold">Global Response Time Trend (ms)</h2>
          {responseSeries.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-500">No response time samples recorded yet.</p>
          ) : (
            <div className="h-72 mt-4">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={responseSeries}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.2} />
                  <XAxis dataKey="timeLabel" tick={{ fontSize: 12 }} />
                  <YAxis unit=" ms" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="responseTime" name="Latency (ms)" stroke="#2563eb" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-base font-semibold mb-3">Service Reliability Breakdown</h2>
        {uptimeData.length === 0 ? (
          <p className="text-sm text-slate-500">Add services to view reliability metrics.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2 pr-4">Service</th>
                  <th className="py-2 pr-4">Total Checks</th>
                  <th className="py-2 pr-4">Up Checks</th>
                  <th className="py-2 pr-4">Failed Checks</th>
                  <th className="py-2 pr-4">Avg Latency</th>
                  <th className="py-2">Uptime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {uptimeData.map((row) => (
                  <tr key={row.serviceId}>
                    <td className="py-2.5 pr-4 font-medium">{row.name}</td>
                    <td className="py-2.5 pr-4">{row.totalChecks}</td>
                    <td className="py-2.5 pr-4 text-emerald-600 dark:text-emerald-400">{row.upChecks}</td>
                    <td className="py-2.5 pr-4 text-red-600 dark:text-red-400">{row.downChecks}</td>
                    <td className="py-2.5 pr-4 font-mono">
                      {row.avgResponseTime !== null ? `${row.avgResponseTime} ms` : '—'}
                    </td>
                    <td className="py-2.5 font-semibold">
                      {row.uptime !== null ? `${row.uptime}%` : '—'}
                    </td>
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
