import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';
import { IncidentStatusBadge, SeverityBadge } from '../components/StatusBadge';
import { SkeletonTable } from '../components/Skeleton';

export const IncidentDetailsPage = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [incident, setIncident] = useState(null);
  const [status, setStatus] = useState('Open');
  const [severity, setSeverity] = useState('High');
  const [resolutionNotes, setResolutionNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiClient
      .get(`/incidents/${id}`)
      .then((res) => {
        const inc = res.data.incident;
        setIncident(inc);
        setStatus(inc.status);
        setSeverity(inc.severity);
        setResolutionNotes(inc.resolutionNotes || '');
      })
      .catch((err) => {
        showToast(err.response?.data?.message || 'Incident not found', 'error');
        navigate('/incidents');
      })
      .finally(() => setLoading(false));
  }, [id, navigate, showToast]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiClient.patch(`/incidents/${id}`, {
        status,
        severity,
        resolutionNotes,
      });
      setIncident(res.data.incident);
      showToast('Incident updated', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update incident', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading || !incident) {
    return <SkeletonTable rows={4} />;
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <Link
          to="/incidents"
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          All Incidents
        </Link>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">{incident.title}</h1>
          <SeverityBadge severity={incident.severity} />
          <IncidentStatusBadge status={incident.status} />
        </div>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Affected service:{' '}
          {incident.serviceId ? (
            <Link to={`/services/${incident.serviceId._id}`} className="text-blue-600 hover:underline">
              {incident.serviceId.name} ({incident.serviceId.url})
            </Link>
          ) : (
            'Unknown'
          )}
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
          <div>
            <p className="text-xs text-slate-500">Source</p>
            <p className="font-medium capitalize">{incident.source}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Started At</p>
            <p className="font-medium">{new Date(incident.startedAt).toLocaleString()}</p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Resolved At</p>
            <p className="font-medium">
              {incident.resolvedAt ? new Date(incident.resolvedAt).toLocaleString() : 'Ongoing'}
            </p>
          </div>
        </div>
        {incident.description && (
          <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
            <p className="text-xs text-slate-500 mb-1">Details</p>
            <p className="text-sm text-slate-700 dark:text-slate-300">{incident.description}</p>
          </div>
        )}
      </div>

      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
      >
        <h2 className="text-base font-semibold">Manage Incident</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="inc-status" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Status
            </label>
            <select
              id="inc-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="Open">Open</option>
              <option value="Investigating">Investigating</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div>
            <label htmlFor="inc-severity" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Severity
            </label>
            <select
              id="inc-severity"
              value={severity}
              onChange={(e) => setSeverity(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="Low">Low</option>
              <option value="Medium">Medium</option>
              <option value="High">High</option>
              <option value="Critical">Critical</option>
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="inc-notes" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Resolution Notes
          </label>
          <textarea
            id="inc-notes"
            rows={4}
            value={resolutionNotes}
            onChange={(e) => setResolutionNotes(e.target.value)}
            placeholder="Document root cause, mitigation steps, and follow-up actions..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm"
          />
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? 'Updating...' : 'Update Incident'}
          </button>
        </div>
      </form>
    </div>
  );
};
