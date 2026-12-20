import { useEffect, useState } from 'react';
import { Database, Plus, ShieldCheck, X } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { RoleBadge, StatusBadge } from '../components/Badges';
import api from '../services/api';

export function UserManagementPage() {
  const [users, setUsers] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    username: '',
    email: '',
    full_name: '',
    role: 'welfare_officer',
    password: '',
  });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = async () => {
    const res = await api.get('/users');
    setUsers(res.data.users || []);
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/users', form);
      setMsg('User account created successfully.');
      setShowForm(false);
      setForm({ username: '', email: '', full_name: '', role: 'welfare_officer', password: '' });
      load();
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not create user.');
    }
  };

  const toggleActive = async (u) => {
    await api.put(`/users/${u.id}`, { is_active: !u.is_active });
    load();
  };

  return (
    <DashboardLayout
      title="User Management"
      subtitle="Manage role-based accounts for Administrators, Welfare Officers, and Personnel"
    >
      {msg && (
        <div className="mb-4 flex items-center justify-between rounded-xl bg-[#E8F5EE] border border-[#D8F3E8] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <span>{msg}</span><button onClick={() => setMsg('')}><X size={16} /></button>
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl bg-[#FDECEC] border border-[#F8CCCC] px-4 py-2.5 text-sm text-[#B84545]">
          {error}
        </div>
      )}

      <div className="mb-4 flex justify-end">
        <button onClick={() => setShowForm(!showForm)} className="pc-btn-primary">
          <Plus size={16} /> Add User Account
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleCreate} className="pc-card p-5 mb-5 grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="pc-label">Full Name *</label>
            <input required className="pc-input" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Username *</label>
            <input required className="pc-input" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Email *</label>
            <input required type="email" className="pc-input" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div>
            <label className="pc-label">Role</label>
            <select className="pc-input" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              <option value="welfare_officer">Welfare Officer</option>
              <option value="admin">Administrator</option>
              <option value="personnel">Personnel</option>
            </select>
          </div>
          <div>
            <label className="pc-label">Initial Password (6+ chars) *</label>
            <input required type="password" minLength={6} className="pc-input" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          </div>
          <div className="flex items-end justify-end gap-2">
            <button type="button" onClick={() => setShowForm(false)} className="pc-btn-outline">Cancel</button>
            <button type="submit" className="pc-btn-primary">Create User</button>
          </div>
        </form>
      )}

      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">User</th>
              <th className="px-4 py-3.5">Email</th>
              <th className="px-4 py-3.5">Role</th>
              <th className="px-4 py-3.5">Status</th>
              <th className="px-4 py-3.5">Last Login</th>
              <th className="px-4 py-3.5 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {users.map((u) => (
              <tr key={u.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3">
                  <p className="font-semibold text-[#243447] text-xs">{u.full_name}</p>
                  <p className="text-[11px] text-[#94A3B8]">@{u.username}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{u.email}</td>
                <td className="px-4 py-3"><RoleBadge role={u.role} /></td>
                <td className="px-4 py-3"><StatusBadge status={u.is_active ? 'Active' : 'Inactive'} /></td>
                <td className="px-4 py-3 text-xs text-[#94A3B8]">
                  {u.last_login_at ? new Date(u.last_login_at).toLocaleString() : 'Never'}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    onClick={() => toggleActive(u)}
                    className="pc-btn-outline px-3 py-1 text-xs"
                  >
                    {u.is_active ? 'Deactivate' : 'Activate'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

export function SettingsLogsPage() {
  const [info, setInfo] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    api.get('/settings/info').then((r) => setInfo(r.data));
    api.get('/activity-logs').then((r) => setLogs(r.data.items || []));
  }, []);

  return (
    <DashboardLayout
      title="Settings & Audit Logs"
      subtitle="Database connection transparency, ethical safeguards, and security audit trail"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
        <div className="pc-card p-5">
          <div className="flex items-center gap-2 text-[#357ABD] mb-3">
            <Database size={18} />
            <h3 className="text-sm font-bold text-[#243447]">Database Connectivity Status</h3>
          </div>
          <p className="text-sm font-semibold text-[#243447]">{info?.database_label || 'Loading...'}</p>
          <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
            MySQL schema DDL is provided in <code>database/schema.sql</code>. Configure{' '}
            <code>DATABASE_URL</code> in <code>.env</code> to connect to a MySQL 8+ server; otherwise,
            SQLite runs seamlessly for local academic demonstration.
          </p>
        </div>

        <div className="pc-card p-5 bg-[#E8F5EE]/50 border-[#D8F3E8]">
          <div className="flex items-center gap-2 text-[#2E7D5B] mb-3">
            <ShieldCheck size={18} />
            <h3 className="text-sm font-bold text-[#243447]">Ethical &amp; Academic Safeguards</h3>
          </div>
          <p className="text-xs text-[#243447] leading-relaxed">{info?.disclaimer}</p>
        </div>
      </div>

      <div className="pc-card overflow-x-auto">
        <div className="border-b border-[#E2E8F0] px-5 py-3.5">
          <h3 className="text-sm font-bold text-[#243447]">Security &amp; Activity Audit Trail</h3>
        </div>
        <table className="w-full text-xs">
          <thead className="bg-[#F8FAFC] text-[#64748B]">
            <tr className="text-left">
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Entity</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 text-[#94A3B8] whitespace-nowrap">
                  {new Date(l.created_at).toLocaleString()}
                </td>
                <td className="px-4 py-2.5 font-semibold text-[#357ABD]">{l.action}</td>
                <td className="px-4 py-2.5 text-[#243447]">{l.user_name} ({l.user_role})</td>
                <td className="px-4 py-2.5 text-[#64748B]">{l.entity_type} {l.entity_id || ''}</td>
                <td className="px-4 py-2.5 text-[#64748B]">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}
