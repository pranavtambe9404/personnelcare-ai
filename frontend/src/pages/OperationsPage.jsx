import { useEffect, useState } from 'react';
import { Plus, X } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { DemoBanner, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

export function DeploymentsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState([]);
  const [personnel, setPersonnel] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    personnel_id: '',
    location_label: '',
    deployment_type: 'Field Duty',
    start_date: new Date().toISOString().slice(0, 10),
    duration_months: 6,
    status: 'Active',
    notes: '',
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const res = await api.get('/deployments');
    setItems(res.data.items || []);
  };

  useEffect(() => {
    load();
    api.get('/personnel?per_page=100').then((r) => setPersonnel(r.data.items || [])).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/deployments', form);
    setMsg('Deployment record added.');
    setShowForm(false);
    load();
  };

  return (
    <DashboardLayout
      title="Deployment Management"
      subtitle="Track deployment locations, durations, and posting types (non-sensitive demo data)"
    >
      <DemoBanner />
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-[#E8F5EE] border border-[#D8F3E8] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span><button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}
      <div className="mb-4 flex justify-end">
        {isAdmin && (
          <button onClick={() => setShowForm(!showForm)} className="pc-btn-primary">
            <Plus size={16} /> Add Deployment
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="pc-card p-5 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="pc-label">Personnel *</label>
            <select required className="pc-input" value={form.personnel_id} onChange={(e) => setForm({ ...form, personnel_id: e.target.value })}>
              <option value="">Select personnel</option>
              {personnel.map((p) => (
                <option key={p.id} value={p.id}>{p.personnel_code} — {p.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Location Label *</label>
            <input required className="pc-input" value={form.location_label} onChange={(e) => setForm({ ...form, location_label: e.target.value })} placeholder="e.g. Northern Sector Post C (Demo)" />
          </div>
          <div>
            <label className="pc-label">Deployment Type</label>
            <select className="pc-input" value={form.deployment_type} onChange={(e) => setForm({ ...form, deployment_type: e.target.value })}>
              {['Field Duty', 'Border Outpost', 'Urban Security', 'Headquarters', 'Disaster Relief', 'Training Posting'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Start Date</label>
            <input type="date" className="pc-input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Duration (months)</label>
            <input type="number" min="1" max="48" className="pc-input" value={form.duration_months} onChange={(e) => setForm({ ...form, duration_months: Number(e.target.value) })} />
          </div>
          <div>
            <label className="pc-label">Status</label>
            <select className="pc-input" value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}>
              <option value="Active">Active</option>
              <option value="Completed">Completed</option>
              <option value="Scheduled">Scheduled</option>
            </select>
          </div>
          <div className="sm:col-span-3 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="pc-btn-outline">Cancel</button>
            <button type="submit" className="pc-btn-primary">Save Deployment</button>
          </div>
        </form>
      )}

      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">Code</th>
              <th className="px-4 py-3.5">Personnel</th>
              <th className="px-4 py-3.5">Location</th>
              <th className="px-4 py-3.5">Type</th>
              <th className="px-4 py-3.5">Start Date</th>
              <th className="px-4 py-3.5">Duration</th>
              <th className="px-4 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-semibold text-[#357ABD]">{d.deployment_code}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#243447]">{d.personnel_name}</p>
                  <p className="text-xs text-[#94A3B8]">{d.personnel_code} · {d.department}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#243447]">{d.location_label}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{d.deployment_type}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{d.start_date}</td>
                <td className="px-4 py-3 font-semibold text-xs text-[#243447]">{d.duration_months} mos</td>
                <td className="px-4 py-3"><StatusBadge status={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

export function DutySchedulesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState([]);
  const [personnel, setPersonnel] = useState([]);
  const [nightOnly, setNightOnly] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    personnel_id: '',
    duty_date: new Date().toISOString().slice(0, 10),
    start_time: '08:00',
    end_time: '18:00',
    total_duty_hours: 10,
    is_night_shift: false,
    rest_period_hours: 7.5,
  });
  const [msg, setMsg] = useState('');

  const load = async (night = nightOnly) => {
    const res = await api.get('/duty-schedules', { params: night ? { night_only: 'true' } : {} });
    setItems(res.data.items || []);
  };

  useEffect(() => {
    load();
    api.get('/personnel?per_page=100').then((r) => setPersonnel(r.data.items || [])).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/duty-schedules', form);
    setMsg('Duty schedule entry logged.');
    setShowForm(false);
    load();
  };

  return (
    <DashboardLayout
      title="Duty Schedules"
      subtitle="Monitor daily duty hours, night shifts, and off-duty recovery rest periods"
    >
      <DemoBanner />
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-[#E8F5EE] border border-[#D8F3E8] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span><button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <label className="inline-flex items-center gap-2 text-sm text-[#243447] cursor-pointer">
          <input
            type="checkbox"
            checked={nightOnly}
            onChange={(e) => { setNightOnly(e.target.checked); load(e.target.checked); }}
            className="rounded border-[#E2E8F0] text-[#4A90E2]"
          />
          Show night shifts only
        </label>
        {isAdmin && (
          <button onClick={() => setShowForm(!showForm)} className="pc-btn-primary">
            <Plus size={16} /> Log Duty Shift
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="pc-card p-5 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="pc-label">Personnel *</label>
            <select required className="pc-input" value={form.personnel_id} onChange={(e) => setForm({ ...form, personnel_id: e.target.value })}>
              <option value="">Select personnel</option>
              {personnel.map((p) => (
                <option key={p.id} value={p.id}>{p.personnel_code} — {p.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Duty Date</label>
            <input type="date" className="pc-input" value={form.duty_date} onChange={(e) => setForm({ ...form, duty_date: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Total Duty Hours</label>
            <input type="number" step="0.5" min="1" max="20" className="pc-input" value={form.total_duty_hours} onChange={(e) => setForm({ ...form, total_duty_hours: Number(e.target.value) })} />
          </div>
          <div>
            <label className="pc-label">Start Time</label>
            <input type="time" className="pc-input" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">End Time</label>
            <input type="time" className="pc-input" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Rest Period (hrs)</label>
            <input type="number" step="0.5" min="1" max="18" className="pc-input" value={form.rest_period_hours} onChange={(e) => setForm({ ...form, rest_period_hours: Number(e.target.value) })} />
          </div>
          <div className="sm:col-span-3 flex items-center justify-between">
            <label className="inline-flex items-center gap-2 text-sm text-[#243447]">
              <input type="checkbox" checked={form.is_night_shift} onChange={(e) => setForm({ ...form, is_night_shift: e.target.checked })} />
              Night Shift Indicator
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={() => setShowForm(false)} className="pc-btn-outline">Cancel</button>
              <button type="submit" className="pc-btn-primary">Save Shift</button>
            </div>
          </div>
        </form>
      )}

      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">Schedule ID</th>
              <th className="px-4 py-3.5">Personnel</th>
              <th className="px-4 py-3.5">Date</th>
              <th className="px-4 py-3.5">Window</th>
              <th className="px-4 py-3.5">Duty Hours</th>
              <th className="px-4 py-3.5">Shift Type</th>
              <th className="px-4 py-3.5">Rest Period</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((d) => (
              <tr key={d.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-semibold text-[#357ABD] text-xs">{d.schedule_code}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#243447]">{d.personnel_name}</p>
                  <p className="text-xs text-[#94A3B8]">{d.personnel_code}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{d.duty_date}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{d.start_time} – {d.end_time}</td>
                <td className="px-4 py-3 font-semibold text-xs text-[#243447]">{d.total_duty_hours} hrs</td>
                <td className="px-4 py-3">
                  {d.is_night_shift ? (
                    <span className="pc-badge-mod">Night Shift</span>
                  ) : (
                    <span className="pc-badge-low">Day Shift</span>
                  )}
                </td>
                <td className="px-4 py-3 text-xs text-[#243447]">{d.rest_period_hours} hrs</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

export function LeaveHistoryPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';
  const [items, setItems] = useState([]);
  const [personnel, setPersonnel] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    personnel_id: '',
    leave_type: 'Earned Leave',
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    approval_status: 'Approved',
  });
  const [msg, setMsg] = useState('');

  const load = async () => {
    const res = await api.get('/leave-history');
    setItems(res.data.items || []);
  };

  useEffect(() => {
    load();
    api.get('/personnel?per_page=100').then((r) => setPersonnel(r.data.items || [])).catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    await api.post('/leave-history', form);
    setMsg('Leave record added.');
    setShowForm(false);
    load();
  };

  return (
    <DashboardLayout
      title="Leave History"
      subtitle="Track recuperation leave, earned leave, and family rest opportunities"
    >
      <DemoBanner />
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-[#E8F5EE] border border-[#D8F3E8] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span><button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}
      <div className="mb-4 flex justify-end">
        {isAdmin && (
          <button onClick={() => setShowForm(!showForm)} className="pc-btn-primary">
            <Plus size={16} /> Record Leave
          </button>
        )}
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="pc-card p-5 mb-5 grid grid-cols-1 sm:grid-cols-4 gap-4">
          <div>
            <label className="pc-label">Personnel *</label>
            <select required className="pc-input" value={form.personnel_id} onChange={(e) => setForm({ ...form, personnel_id: e.target.value })}>
              <option value="">Select personnel</option>
              {personnel.map((p) => (
                <option key={p.id} value={p.id}>{p.personnel_code} — {p.full_name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Leave Type</label>
            <select className="pc-input" value={form.leave_type} onChange={(e) => setForm({ ...form, leave_type: e.target.value })}>
              {['Earned Leave', 'Casual Leave', 'Medical Leave', 'Family Emergency', 'Rest & Recuperation'].map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Start Date</label>
            <input type="date" className="pc-input" value={form.start_date} onChange={(e) => setForm({ ...form, start_date: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">End Date</label>
            <input type="date" className="pc-input" value={form.end_date} onChange={(e) => setForm({ ...form, end_date: e.target.value })} />
          </div>
          <div className="sm:col-span-4 flex justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="pc-btn-outline">Cancel</button>
            <button type="submit" className="pc-btn-primary">Save Leave</button>
          </div>
        </form>
      )}

      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">Leave ID</th>
              <th className="px-4 py-3.5">Personnel</th>
              <th className="px-4 py-3.5">Type</th>
              <th className="px-4 py-3.5">Dates</th>
              <th className="px-4 py-3.5">Days</th>
              <th className="px-4 py-3.5">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((lv) => (
              <tr key={lv.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-semibold text-[#357ABD]">{lv.leave_code}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#243447]">{lv.personnel_name}</p>
                  <p className="text-xs text-[#94A3B8]">{lv.personnel_code}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#243447]">{lv.leave_type}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{lv.start_date} → {lv.end_date}</td>
                <td className="px-4 py-3 font-semibold text-xs text-[#243447]">{lv.leave_days} days</td>
                <td className="px-4 py-3"><StatusBadge status={lv.approval_status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
