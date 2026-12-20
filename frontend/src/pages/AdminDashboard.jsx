import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  BrainCircuit,
  ClipboardCheck,
  FileDown,
  Search,
  UserCheck,
  Users,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatCard from '../components/StatCard';
import { DemoBanner, RiskBadge, StatusBadge } from '../components/Badges';
import api from '../services/api';

const PIE_COLORS = ['#52B788', '#F4B942', '#E57373'];
const DEPT_COLORS = ['#4A90E2', '#52B788', '#7FB3F0', '#84CFA9', '#F4B942', '#94A3B8'];

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [days, setDays] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);

  const load = async (daysFilter = days) => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard/admin', {
        params: daysFilter ? { days: daysFilter } : {},
      });
      setData(res.data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFilterChange = (val) => {
    setDays(val);
    load(val);
  };

  const handleSearch = (e) => {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/admin/personnel?search=${encodeURIComponent(searchTerm.trim())}`);
    }
  };

  const summary = data?.summary || {};

  return (
    <DashboardLayout
      title="Administrator Dashboard"
      subtitle="Live database-driven overview of personnel wellness, workload, and AI risk indicators"
    >
      <DemoBanner />

      {/* Toolbar: Search, Date Filter, Quick Actions */}
      <div className="mb-6 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <form onSubmit={handleSearch} className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search personnel by name, ID, or location..."
            className="pc-input pl-10"
          />
        </form>
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={days}
            onChange={(e) => handleFilterChange(e.target.value)}
            className="pc-input w-auto py-2"
          >
            <option value="">All Time Records</option>
            <option value="30">Last 30 Days</option>
            <option value="60">Last 60 Days</option>
            <option value="90">Last 90 Days</option>
          </select>
          <button onClick={() => navigate('/admin/predictions')} className="pc-btn-secondary">
            <BrainCircuit size={16} />
            Run AI Check
          </button>
          <button onClick={() => navigate('/admin/analytics')} className="pc-btn-primary">
            <FileDown size={16} />
            Reports
          </button>
        </div>
      </div>

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {[1, 2, 3, 4, 5].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* 5 KPI Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
            <StatCard
              title="Total Personnel"
              value={summary.total_personnel ?? 0}
              subtitle="Synthetic demo roster"
              icon={Users}
              tone="blue"
            />
            <StatCard
              title="Active Personnel"
              value={summary.active_personnel ?? 0}
              subtitle="Currently assigned"
              icon={UserCheck}
              tone="green"
            />
            <StatCard
              title="Welfare Review"
              value={summary.requiring_welfare_review ?? 0}
              subtitle={`${summary.high_risk_count ?? 0} High · ${summary.moderate_risk_count ?? 0} Moderate`}
              icon={AlertTriangle}
              tone="rose"
            />
            <StatCard
              title="Surveys Submitted"
              value={summary.total_surveys ?? 0}
              subtitle={`Avg score ${summary.avg_wellness_score ?? 0}/100`}
              icon={ClipboardCheck}
              tone="softBlue"
            />
            <StatCard
              title="Pending Follow-ups"
              value={summary.pending_followups ?? 0}
              subtitle={`${summary.resolved_alerts ?? 0} resolved alerts`}
              icon={Bell}
              tone="amber"
            />
          </div>

          {/* 6 Interactive Charts Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            {/* 1. Personnel Distribution by Department */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">
                Personnel Distribution by Department
              </h3>
              <p className="text-xs text-[#64748B] mb-4">Active demo roster across service units</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.department_distribution || []} layout="vertical" margin={{ left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11, fill: '#243447' }} />
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Bar dataKey="value" name="Personnel" radius={[0, 8, 8, 0]}>
                      {(data?.department_distribution || []).map((_, idx) => (
                        <Cell key={idx} fill={DEPT_COLORS[idx % DEPT_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 2. Risk Indicator Distribution */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">
                AI Risk Indicator Distribution
              </h3>
              <p className="text-xs text-[#64748B] mb-4">Latest trained-model classification per personnel</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data?.risk_distribution || []}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="48%"
                      innerRadius={56}
                      outerRadius={88}
                      paddingAngle={3}
                    >
                      {(data?.risk_distribution || []).map((_, idx) => (
                        <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 3. Monthly Wellness Assessment Trends */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">
                Monthly Wellness Assessment Trends
              </h3>
              <p className="text-xs text-[#64748B] mb-4">Average self-reported well-being score (0–100)</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={data?.monthly_trends || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Line
                      type="monotone"
                      dataKey="avg_wellness"
                      name="Avg Wellness Score"
                      stroke="#52B788"
                      strokeWidth={3}
                      dot={{ r: 4, fill: '#52B788' }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. Deployment Duration Analysis */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">
                Deployment Duration Analysis
              </h3>
              <p className="text-xs text-[#64748B] mb-4">Personnel grouped by current deployment length</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.deployment_duration || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Bar dataKey="count" name="Personnel" fill="#4A90E2" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. Duty-Hour Distribution */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">Duty-Hour Distribution</h3>
              <p className="text-xs text-[#64748B] mb-4">Logged shift lengths across duty records</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.duty_hour_distribution || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="range" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Bar dataKey="count" name="Shifts" fill="#7FB3F0" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. Welfare Follow-up Status */}
            <div className="pc-card p-5">
              <h3 className="text-sm font-bold text-[#243447] mb-1">Welfare Follow-Up Status</h3>
              <p className="text-xs text-[#64748B] mb-4">Current progress of confidential review queue</p>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data?.alert_status || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                    <Tooltip
                      contentStyle={{ background: '#FFFFFF', border: '1px solid #E2E8F0', borderRadius: 12 }}
                    />
                    <Bar dataKey="count" name="Alerts" radius={[8, 8, 0, 0]}>
                      <Cell fill="#E57373" />
                      <Cell fill="#4A90E2" />
                      <Cell fill="#F4B942" />
                      <Cell fill="#52B788" />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Bottom Panels: Recent Welfare Alerts + Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 pc-card p-5">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-bold text-[#243447]">Recent Welfare Alerts</h3>
                  <p className="text-xs text-[#64748B]">Requests for confidential human officer review</p>
                </div>
                <button
                  onClick={() => navigate('/admin/alerts')}
                  className="text-xs font-semibold text-[#4A90E2] hover:text-[#357ABD] inline-flex items-center gap-1"
                >
                  View All <ArrowRight size={14} />
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] text-left text-xs font-semibold text-[#64748B]">
                      <th className="py-2.5 pr-3">Alert</th>
                      <th className="py-2.5 pr-3">Personnel</th>
                      <th className="py-2.5 pr-3">Indicator</th>
                      <th className="py-2.5 pr-3">Officer</th>
                      <th className="py-2.5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {(data?.recent_alerts || []).map((al) => (
                      <tr key={al.id} className="hover:bg-[#F8FAFC]">
                        <td className="py-3 pr-3 font-semibold text-[#357ABD]">{al.alert_code}</td>
                        <td className="py-3 pr-3">
                          <p className="font-medium text-[#243447]">{al.personnel_name}</p>
                          <p className="text-xs text-[#94A3B8]">{al.department}</p>
                        </td>
                        <td className="py-3 pr-3">
                          <RiskBadge category={al.risk_category} />
                        </td>
                        <td className="py-3 pr-3 text-xs text-[#64748B]">{al.assigned_officer_name}</td>
                        <td className="py-3">
                          <StatusBadge status={al.status} />
                        </td>
                      </tr>
                    ))}
                    {(!data?.recent_alerts || data.recent_alerts.length === 0) && (
                      <tr>
                        <td colSpan={5} className="py-6 text-center text-xs text-[#94A3B8]">
                          No welfare alerts recorded yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="pc-card p-5">
              <div className="flex items-center gap-2 mb-4">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E8F5EE] text-[#2E7D5B]">
                  <Activity size={16} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#243447]">Recent Activity</h3>
                  <p className="text-xs text-[#64748B]">Audit log events</p>
                </div>
              </div>
              <div className="space-y-3">
                {(data?.recent_activity || []).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#357ABD]">{log.action}</span>
                      <span className="text-[10px] text-[#94A3B8]">
                        {log.created_at ? new Date(log.created_at).toLocaleDateString() : ''}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#243447] line-clamp-2">{log.details}</p>
                    <p className="mt-1 text-[11px] text-[#94A3B8]">{log.user_name}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}
