import { useEffect, useState } from 'react';
import { MessageSquarePlus, Search, X } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { DemoBanner, RiskBadge, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const STATUSES = ['New', 'Under Review', 'Follow-up Scheduled', 'Resolved'];

export function AlertsPage({ title = 'Welfare Alerts', subtitle }) {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [alerts, setAlerts] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [activeAlert, setActiveAlert] = useState(null);
  const [followupForm, setFollowupForm] = useState({
    action_taken: '',
    follow_up_notes: '',
    scheduled_date: '',
    status_after: 'Under Review',
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const res = await api.get('/alerts', {
      params: { search, status: statusFilter, risk_category: riskFilter },
    });
    setAlerts(res.data.items || []);
  };

  useEffect(() => {
    load();
    if (isAdmin) {
      api.get('/users/officers').then((r) => setOfficers(r.data.officers || [])).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, riskFilter]);

  const handleAssign = async (alertId, officerId) => {
    await api.put(`/alerts/${alertId}`, { assigned_officer_id: officerId || null });
    setMsg('Assigned welfare officer updated.');
    load();
  };

  const handleStatusChange = async (alertId, status) => {
    await api.put(`/alerts/${alertId}`, { status });
    setMsg(`Alert status updated to ${status}.`);
    load();
  };

  const submitFollowup = async (e) => {
    e.preventDefault();
    if (!activeAlert) return;
    await api.post(`/alerts/${activeAlert.id}/followups`, followupForm);
    setMsg(`Follow-up recorded for ${activeAlert.alert_code}.`);
    setActiveAlert(null);
    setFollowupForm({ action_taken: '', follow_up_notes: '', scheduled_date: '', status_after: 'Under Review' });
    load();
  };

  return (
    <DashboardLayout
      title={title}
      subtitle={
        subtitle ||
        'Confidential requests for supportive human welfare review — never automatic disciplinary actions'
      }
    >
      <DemoBanner />
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D8F3E8] bg-[#E8F5EE] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span><button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}

      {/* Filters */}
      <div className="pc-card p-4 mb-5 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
          <input
            className="pc-input pl-10"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search alert code, personnel name, or note..."
          />
        </div>
        <select className="pc-input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All Statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <select className="pc-input w-auto" value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)}>
          <option value="">All Risk Levels</option>
          <option value="High Risk Indicator">High Risk Indicator</option>
          <option value="Moderate Risk Indicator">Moderate Risk Indicator</option>
        </select>
        <button onClick={load} className="pc-btn-outline">Filter</button>
      </div>

      {/* Alert Cards */}
      <div className="space-y-4">
        {alerts.length === 0 ? (
          <div className="pc-card p-10 text-center text-sm text-[#94A3B8]">
            No welfare alerts match the selected filters.
          </div>
        ) : (
          alerts.map((al) => (
            <div key={al.id} className="pc-card p-5">
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-sm text-[#357ABD]">{al.alert_code}</span>
                    <RiskBadge category={al.risk_category} />
                    <StatusBadge status={al.status} />
                    <span className="text-xs text-[#94A3B8]">
                      {new Date(al.alert_date).toLocaleDateString()}
                    </span>
                  </div>
                  <h4 className="text-base font-bold text-[#243447]">
                    {al.personnel_name}{' '}
                    <span className="text-xs font-medium text-[#94A3B8]">
                      ({al.personnel_code} · {al.department})
                    </span>
                  </h4>
                  <p className="text-xs text-[#64748B] leading-relaxed">{al.description}</p>
                </div>

                <div className="flex flex-col sm:flex-row lg:flex-col gap-2 shrink-0 min-w-[210px]">
                  {isAdmin && (
                    <select
                      className="pc-input py-1.5 text-xs"
                      value={al.assigned_officer_id || ''}
                      onChange={(e) => handleAssign(al.id, e.target.value)}
                    >
                      <option value="">Assign Welfare Officer</option>
                      {officers.map((o) => (
                        <option key={o.id} value={o.id}>{o.full_name}</option>
                      ))}
                    </select>
                  )}
                  <select
                    className="pc-input py-1.5 text-xs"
                    value={al.status}
                    onChange={(e) => handleStatusChange(al.id, e.target.value)}
                  >
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <button
                    onClick={() => {
                      setActiveAlert(al);
                      setFollowupForm({
                        action_taken: '',
                        follow_up_notes: '',
                        scheduled_date: '',
                        status_after: al.status === 'New' ? 'Under Review' : al.status,
                      });
                    }}
                    className="pc-btn-secondary py-1.5 text-xs"
                  >
                    <MessageSquarePlus size={14} /> Add Follow-up ({al.followup_count})
                  </button>
                </div>
              </div>

              {al.followups && al.followups.length > 0 && (
                <div className="mt-4 pt-3 border-t border-[#E2E8F0] space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[#64748B]">
                    Follow-up History
                  </p>
                  {al.followups.map((fu) => (
                    <div key={fu.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs">
                      <div className="flex flex-wrap justify-between gap-2">
                        <span className="font-semibold text-[#243447]">{fu.action_taken}</span>
                        <span className="text-[#94A3B8]">
                          {fu.officer_name} · {new Date(fu.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="text-[#64748B] mt-0.5">{fu.follow_up_notes}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Follow-up Modal */}
      {activeAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#243447]/30 p-4 backdrop-blur-[1px]">
          <form onSubmit={submitFollowup} className="pc-card w-full max-w-lg p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-[#243447]">
                Record Welfare Follow-up · {activeAlert.alert_code}
              </h3>
              <button type="button" onClick={() => setActiveAlert(null)}><X size={20} /></button>
            </div>
            <div>
              <label className="pc-label">Support Action Taken *</label>
              <input
                required
                className="pc-input"
                placeholder="e.g. Scheduled confidential welfare check-in"
                value={followupForm.action_taken}
                onChange={(e) => setFollowupForm({ ...followupForm, action_taken: e.target.value })}
              />
            </div>
            <div>
              <label className="pc-label">Follow-up Notes *</label>
              <textarea
                required
                rows={4}
                className="pc-input"
                placeholder="Document supportive discussion, rest adjustments, or counseling resources shared..."
                value={followupForm.follow_up_notes}
                onChange={(e) => setFollowupForm({ ...followupForm, follow_up_notes: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="pc-label">Scheduled Date (optional)</label>
                <input
                  type="date"
                  className="pc-input"
                  value={followupForm.scheduled_date}
                  onChange={(e) => setFollowupForm({ ...followupForm, scheduled_date: e.target.value })}
                />
              </div>
              <div>
                <label className="pc-label">Updated Status</label>
                <select
                  className="pc-input"
                  value={followupForm.status_after}
                  onChange={(e) => setFollowupForm({ ...followupForm, status_after: e.target.value })}
                >
                  {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setActiveAlert(null)} className="pc-btn-outline">Cancel</button>
              <button type="submit" className="pc-btn-primary">Save Follow-up</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}

export function FollowupsPage() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get('/alerts/followups/all').then((r) => setItems(r.data.items || []));
  }, []);

  return (
    <DashboardLayout
      title="Welfare Follow-ups Log"
      subtitle="Chronological log of supportive check-ins and recorded actions"
    >
      <DemoBanner />
      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">Alert</th>
              <th className="px-4 py-3.5">Personnel</th>
              <th className="px-4 py-3.5">Action Taken</th>
              <th className="px-4 py-3.5">Notes</th>
              <th className="px-4 py-3.5">Officer</th>
              <th className="px-4 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((fu) => (
              <tr key={fu.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-semibold text-[#357ABD] text-xs">{fu.alert_code}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#243447] text-xs">{fu.personnel_name}</p>
                  <p className="text-[11px] text-[#94A3B8]">{fu.personnel_code}</p>
                </td>
                <td className="px-4 py-3 text-xs font-semibold text-[#243447]">{fu.action_taken}</td>
                <td className="px-4 py-3 text-xs text-[#64748B] max-w-xs">{fu.follow_up_notes}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{fu.officer_name}</td>
                <td className="px-4 py-3"><StatusBadge status={fu.status_after} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
