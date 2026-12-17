import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import apiClient from '../api/client';
import { useToast } from '../context/ToastContext';

export const ServiceFormPage = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [name, setName] = useState('');
  const [url, setUrl] = useState('');
  const [description, setDescription] = useState('');
  const [checkInterval, setCheckInterval] = useState(1);
  const [enabled, setEnabled] = useState(true);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEdit) return;
    apiClient
      .get(`/services/${id}`)
      .then((res) => {
        const svc = res.data.service;
        setName(svc.name);
        setUrl(svc.url);
        setDescription(svc.description || '');
        setCheckInterval(svc.checkInterval || 1);
        setEnabled(svc.enabled);
      })
      .catch((err) => {
        showToast(err.response?.data?.message || 'Failed to load service', 'error');
        navigate('/services');
      })
      .finally(() => setLoading(false));
  }, [id, isEdit, navigate, showToast]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    const payload = {
      name: name.trim(),
      url: url.trim(),
      description: description.trim(),
      checkInterval: Number(checkInterval),
      enabled,
    };

    try {
      if (isEdit) {
        await apiClient.put(`/services/${id}`, payload);
        showToast('Service updated successfully', 'success');
        navigate(`/services/${id}`);
      } else {
        const res = await apiClient.post('/services', payload);
        showToast('Service added successfully', 'success');
        navigate(`/services/${res.data.service._id}`);
      }
    } catch (err) {
      const msg = err.response?.data?.message || 'Failed to save service';
      setError(msg);
      showToast(msg, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="h-64 rounded-xl bg-slate-200 dark:bg-slate-800 animate-pulse" />;
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <Link
          to={isEdit ? `/services/${id}` : '/services'}
          className="inline-flex items-center gap-1.5 text-sm text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
          {isEdit ? 'Edit Monitored Service' : 'Add New Service'}
        </h1>
      </div>

      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        {error && (
          <div role="alert" className="rounded-lg border border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/60 px-3.5 py-2.5 text-sm text-red-700 dark:text-red-300">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="service-name" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Service Name
          </label>
          <input
            id="service-name"
            type="text"
            required
            minLength={2}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Payment Gateway API"
            className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div>
          <label htmlFor="service-url" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Endpoint URL (HTTP/HTTPS)
          </label>
          <input
            id="service-url"
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://api.example.com/health"
            className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Only public HTTP/HTTPS URLs are permitted. Private IPs and localhost are blocked for SSRF protection.
          </p>
        </div>

        <div>
          <label htmlFor="service-desc" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
            Description
          </label>
          <textarea
            id="service-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional notes about this endpoint..."
            className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="check-interval" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Check Interval (minutes)
            </label>
            <select
              id="check-interval"
              value={checkInterval}
              onChange={(e) => setCheckInterval(Number(e.target.value))}
              className="mt-1.5 w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value={1}>Every 1 minute</option>
              <option value={5}>Every 5 minutes</option>
              <option value={10}>Every 10 minutes</option>
              <option value={15}>Every 15 minutes</option>
              <option value={30}>Every 30 minutes</option>
              <option value={60}>Every 60 minutes</option>
            </select>
          </div>

          <div className="flex items-center pt-6">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Enable automated monitoring
              </span>
            </label>
          </div>
        </div>

        <div className="flex justify-end gap-3 pt-2">
          <Link
            to={isEdit ? `/services/${id}` : '/services'}
            className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-blue-600 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Service'}
          </button>
        </div>
      </form>
    </div>
  );
};
