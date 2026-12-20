import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { DemoBanner, RiskBadge, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const EMPTY_FORM = {
  full_name: '',
  department: 'Rapid Response Wing',
  designation: 'Constable',
  age_range: '26-35',
  gender: 'Prefer not to specify',
  joining_date: '2022-01-15',
  current_location: 'Central Transit Hub (Demo)',
  deployment_duration_months: 6,
  duty_schedule_pattern: 'Rotating Day/Night',
  transfer_frequency_2yr: 1,
  contact_email: '',
  contact_phone: '',
  employment_status: 'Active',
  assigned_officer_id: '',
};

export default function PersonnelPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [searchParams] = useSearchParams();

  const [items, setItems] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [officers, setOfficers] = useState([]);
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [dept, setDept] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [detail, setDetail] = useState(null);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadList = async (p = page) => {
    setLoading(true);
    try {
      const res = await api.get('/personnel', {
        params: { search, department: dept, status, page: p, per_page: 10 },
      });
      setItems(res.data.items);
      setDepartments(res.data.departments || []);
      setPages(res.data.pages || 1);
      setTotal(res.data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadList(1);
    if (isAdmin) {
      api.get('/users/officers').then((r) => setOfficers(r.data.officers || [])).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dept, status]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    loadList(1);
  };

  const openAdd = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setModalOpen(true);
  };

  const openEdit = (row) => {
    setEditingId(row.id);
    setForm({
      full_name: row.full_name || '',
      department: row.department || '',
      designation: row.designation || '',
      age_range: row.age_range || '26-35',
      gender: row.gender || 'Prefer not to specify',
      joining_date: row.joining_date || '2022-01-15',
      current_location: row.current_location || '',
      deployment_duration_months: row.deployment_duration_months ?? 1,
      duty_schedule_pattern: row.duty_schedule_pattern || 'Rotating Day/Night',
      transfer_frequency_2yr: row.transfer_frequency_2yr ?? 0,
      contact_email: row.contact_email || '',
      contact_phone: row.contact_phone || '',
      employment_status: row.employment_status || 'Active',
      assigned_officer_id: row.assigned_officer_id || '',
    });
    setError('');
    setModalOpen(true);
  };

  const openDetail = async (id) => {
    const res = await api.get(`/personnel/${id}`);
    setDetail(res.data);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setError('');
    try {
      if (editingId) {
        await api.put(`/personnel/${editingId}`, form);
        setMsg('Personnel record updated.');
      } else {
        await api.post('/personnel', form);
        setMsg('New personnel record created.');
      }
      setModalOpen(false);
      loadList(page);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not save personnel record.');
    }
  };

  const handleDeactivate = async (row) => {
    if (!window.confirm(`Mark ${row.full_name} (${row.personnel_code}) as Inactive?`)) return;
    await api.delete(`/personnel/${row.id}?mode=deactivate`);
    setMsg(`Deactivated ${row.personnel_code}.`);
    loadList(page);
  };

  return (
    <DashboardLayout
      title={isAdmin ? 'Personnel Management' : 'Assigned Cases'}
      subtitle={
        isAdmin
          ? 'Manage fictional demo personnel records, deployments, and officer assignments'
          : 'Personnel assigned to your confidential welfare review portfolio'
      }
    >
      <DemoBanner />

      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl border border-[#D8F3E8] bg-[#E8F5EE] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span>
          <button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}

      {/* Filter Bar */}
      <div className="pc-card p-4 mb-5 flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
        <form onSubmit={handleSearch} className="flex flex-wrap gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, ID, designation..."
              className="pc-input pl-10"
            />
          </div>
          <select value={dept} onChange={(e) => { setDept(e.target.value); setPage(1); }} className="pc-input w-auto">
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="pc-input w-auto">
            <option value="">All Statuses</option>
            <option value="Active">Active</option>
            <option value="On Leave">On Leave</option>
            <option value="In Training">In Training</option>
            <option value="Inactive">Inactive</option>
          </select>
          <button type="submit" className="pc-btn-outline">Search</button>
        </form>
        {isAdmin && (
          <button onClick={openAdd} className="pc-btn-primary shrink-0">
            <Plus size={16} /> Add Personnel
          </button>
        )}
      </div>

      {/* Table */}
      <div className="pc-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
              <tr className="text-left text-xs font-semibold text-[#357ABD]">
                <th className="px-4 py-3.5">Personnel ID</th>
                <th className="px-4 py-3.5">Name &amp; Designation</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">Deployment</th>
                <th className="px-4 py-3.5">Wellness</th>
                <th className="px-4 py-3.5">AI Indicator</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#94A3B8]">Loading records...</td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-[#94A3B8]">No matching personnel found.</td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC] transition">
                    <td className="px-4 py-3 font-semibold text-[#357ABD] whitespace-nowrap">{row.personnel_code}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#243447]">{row.full_name}</p>
                      <p className="text-xs text-[#94A3B8]">{row.designation}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748B]">{row.department}</td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-medium text-[#243447]">{row.current_location}</p>
                      <p className="text-[11px] text-[#94A3B8]">{row.deployment_duration_months} months</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-[#243447]">
                      {row.latest_wellness_score != null ? `${row.latest_wellness_score}/100` : '—'}
                    </td>
                    <td className="px-4 py-3"><RiskBadge category={row.latest_risk_category} /></td>
                    <td className="px-4 py-3"><StatusBadge status={row.employment_status} /></td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => openDetail(row.id)}
                          title="View Details"
                          className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#4A90E2] hover:bg-[#F0F7FF]"
                        >
                          <Eye size={15} />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              onClick={() => openEdit(row)}
                              title="Edit Record"
                              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#52B788] hover:bg-[#E8F5EE]"
                            >
                              <Edit3 size={15} />
                            </button>
                            <button
                              onClick={() => handleDeactivate(row)}
                              title="Deactivate"
                              className="rounded-lg border border-[#E2E8F0] p-1.5 text-[#E57373] hover:bg-[#FDECEC]"
                            >
                              <Trash2 size={15} />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[#E2E8F0] px-4 py-3 text-xs text-[#64748B]">
          <span>Showing page {page} of {pages} ({total} total records)</span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => { const np = page - 1; setPage(np); loadList(np); }}
              className="pc-btn-outline px-2.5 py-1.5 text-xs"
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              disabled={page >= pages}
              onClick={() => { const np = page + 1; setPage(np); loadList(np); }}
              className="pc-btn-outline px-2.5 py-1.5 text-xs"
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#243447]/30 p-4 backdrop-blur-[1px]">
          <div className="pc-card w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-[#243447]">
                {editingId ? 'Edit Personnel Record' : 'Add New Personnel Record'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]">
                <X size={20} />
              </button>
            </div>
            {error && <div className="mb-4 rounded-xl bg-[#FDECEC] px-3 py-2 text-xs text-[#B84545]">{error}</div>}
            <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="pc-label">Full Name *</label>
                <input required className="pc-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Department *</label>
                <input required className="pc-input" value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Designation *</label>
                <input required className="pc-input" value={form.designation} onChange={(e) => setForm({ ...form, designation: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Current Deployment Location *</label>
                <input required className="pc-input" value={form.current_location} onChange={(e) => setForm({ ...form, current_location: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Age Range</label>
                <select className="pc-input" value={form.age_range} onChange={(e) => setForm({ ...form, age_range: e.target.value })}>
                  <option value="21-25">21-25</option>
                  <option value="26-35">26-35</option>
                  <option value="36-45">36-45</option>
                  <option value="46-55">46-55</option>
                </select>
              </div>
              <div>
                <label className="pc-label">Gender (optional, excluded from ML)</label>
                <select className="pc-input" value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })}>
                  <option value="Prefer not to specify">Prefer not to specify</option>
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>
              <div>
                <label className="pc-label">Joining Date</label>
                <input type="date" className="pc-input" value={form.joining_date} onChange={(e) => setForm({ ...form, joining_date: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Deployment Duration (months)</label>
                <input type="number" min="0" max="60" className="pc-input" value={form.deployment_duration_months} onChange={(e) => setForm({ ...form, deployment_duration_months: Number(e.target.value) })} />
              </div>
              <div>
                <label className="pc-label">Duty Schedule Pattern</label>
                <input className="pc-input" value={form.duty_schedule_pattern} onChange={(e) => setForm({ ...form, duty_schedule_pattern: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Employment Status</label>
                <select className="pc-input" value={form.employment_status} onChange={(e) => setForm({ ...form, employment_status: e.target.value })}>
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="In Training">In Training</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
              <div>
                <label className="pc-label">Contact Email (restricted)</label>
                <input type="email" className="pc-input" value={form.contact_email} onChange={(e) => setForm({ ...form, contact_email: e.target.value })} />
              </div>
              <div>
                <label className="pc-label">Assigned Welfare Officer</label>
                <select className="pc-input" value={form.assigned_officer_id} onChange={(e) => setForm({ ...form, assigned_officer_id: e.target.value })}>
                  <option value="">Unassigned</option>
                  {officers.map((o) => (
                    <option key={o.id} value={o.id}>{o.full_name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2.5 pt-2">
                <button type="button" onClick={() => setModalOpen(false)} className="pc-btn-outline">Cancel</button>
                <button type="submit" className="pc-btn-primary">{editingId ? 'Save Changes' : 'Create Record'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Detail Drawer / Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#243447]/30 p-4 backdrop-blur-[1px]">
          <div className="pc-card w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <span className="pc-badge-blue mb-1">{detail.personnel.personnel_code}</span>
                <h3 className="text-xl font-bold text-[#243447]">{detail.personnel.full_name}</h3>
                <p className="text-xs text-[#64748B]">
                  {detail.personnel.designation} · {detail.personnel.department} · {detail.personnel.current_location}
                </p>
              </div>
              <button onClick={() => setDetail(null)} className="rounded-lg p-1 text-[#64748B] hover:bg-[#F1F5F9]">
                <X size={20} />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
              <div className="rounded-xl bg-[#F0F7FF] p-3">
                <p className="text-[11px] text-[#64748B]">Deployment</p>
                <p className="text-sm font-bold text-[#243447]">{detail.personnel.deployment_duration_months} mos</p>
              </div>
              <div className="rounded-xl bg-[#E8F5EE] p-3">
                <p className="text-[11px] text-[#64748B]">Transfers (2yr)</p>
                <p className="text-sm font-bold text-[#243447]">{detail.personnel.transfer_frequency_2yr}</p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[11px] text-[#64748B]">Status</p>
                <div className="mt-0.5"><StatusBadge status={detail.personnel.employment_status} /></div>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3">
                <p className="text-[11px] text-[#64748B]">Welfare Officer</p>
                <p className="text-xs font-semibold text-[#243447] truncate">{detail.personnel.assigned_officer_name || 'Unassigned'}</p>
              </div>
            </div>

            <h4 className="text-sm font-bold text-[#243447] mb-2">Recent AI Risk Indicator Predictions</h4>
            {detail.predictions.length === 0 ? (
              <p className="text-xs text-[#94A3B8] mb-4">No predictions recorded yet.</p>
            ) : (
              <div className="space-y-2 mb-5">
                {detail.predictions.map((pr) => (
                  <div key={pr.id} className="rounded-xl border border-[#E2E8F0] p-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <RiskBadge category={pr.risk_category} />
                      <p className="text-[11px] text-[#94A3B8] mt-1">
                        Model {pr.model_version_tag} · {new Date(pr.predicted_at).toLocaleString()}
                      </p>
                    </div>
                    <div className="flex gap-3 text-xs text-[#64748B]">
                      <span>Low: <b>{(pr.probabilities['Low Risk Indicator'] * 100).toFixed(0)}%</b></span>
                      <span>Mod: <b>{(pr.probabilities['Moderate Risk Indicator'] * 100).toFixed(0)}%</b></span>
                      <span>High: <b>{(pr.probabilities['High Risk Indicator'] * 100).toFixed(0)}%</b></span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <h4 className="text-sm font-bold text-[#243447] mb-2">Recent Duty Schedules</h4>
            <div className="overflow-x-auto border border-[#E2E8F0] rounded-xl">
              <table className="w-full text-xs">
                <thead className="bg-[#F8FAFC] text-[#64748B]">
                  <tr>
                    <th className="px-3 py-2 text-left">Date</th>
                    <th className="px-3 py-2 text-left">Shift</th>
                    <th className="px-3 py-2 text-left">Hours</th>
                    <th className="px-3 py-2 text-left">Rest</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {detail.duty_schedules.slice(0, 6).map((d) => (
                    <tr key={d.id}>
                      <td className="px-3 py-2">{d.duty_date}</td>
                      <td className="px-3 py-2">{d.is_night_shift ? 'Night Shift' : 'Day Shift'} ({d.start_time}-{d.end_time})</td>
                      <td className="px-3 py-2 font-semibold">{d.total_duty_hours} hrs</td>
                      <td className="px-3 py-2">{d.rest_period_hours} hrs</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
