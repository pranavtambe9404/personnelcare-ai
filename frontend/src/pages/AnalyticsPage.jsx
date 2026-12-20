import { useEffect, useState } from 'react';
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
import { FileDown } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatCard from '../components/StatCard';
import { DemoBanner } from '../components/Badges';
import { Activity, Bell, HeartPulse, Users } from 'lucide-react';
import api from '../services/api';

const PIE_COLORS = ['#52B788', '#F4B942', '#E57373'];

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [filters, setFilters] = useState({
    department: '',
    deployment_status: '',
    risk_category: '',
    days: '',
  });
  const [downloading, setDownloading] = useState(false);

  const load = async (f = filters) => {
    const params = {};
    if (f.department) params.department = f.department;
    if (f.deployment_status) params.deployment_status = f.deployment_status;
    if (f.risk_category) params.risk_category = f.risk_category;
    if (f.days) params.days = f.days;
    const res = await api.get('/analytics/overview', { params });
    setData(res.data);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateFilter = (key, val) => {
    const next = { ...filters, [key]: val };
    setFilters(next);
    load(next);
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const params = {};
      if (filters.department) params.department = filters.department;
      if (filters.deployment_status) params.deployment_status = filters.deployment_status;
      if (filters.risk_category) params.risk_category = filters.risk_category;
      if (filters.days) params.days = filters.days;
      const res = await api.get('/analytics/export-pdf', { params, responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `PersonnelCare_AI_Report_${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  };

  const s = data?.summary || {};

  return (
    <DashboardLayout
      title="Analytics & Aggregate Reports"
      subtitle="Privacy-preserving aggregate trends, department comparisons, and PDF report export"
    >
      <DemoBanner />

      {/* Filter Bar + PDF Export */}
      <div className="pc-card p-4 mb-5 flex flex-wrap items-end justify-between gap-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 flex-1 min-w-[280px]">
          <div>
            <label className="pc-label">Department</label>
            <select
              className="pc-input py-2"
              value={filters.department}
              onChange={(e) => updateFilter('department', e.target.value)}
            >
              <option value="">All Departments</option>
              {(data?.available_departments || []).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="pc-label">Status</label>
            <select
              className="pc-input py-2"
              value={filters.deployment_status}
              onChange={(e) => updateFilter('deployment_status', e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="Active">Active</option>
              <option value="On Leave">On Leave</option>
              <option value="In Training">In Training</option>
            </select>
          </div>
          <div>
            <label className="pc-label">Risk Category</label>
            <select
              className="pc-input py-2"
              value={filters.risk_category}
              onChange={(e) => updateFilter('risk_category', e.target.value)}
            >
              <option value="">All Categories</option>
              <option value="Low Risk Indicator">Low Risk</option>
              <option value="Moderate Risk Indicator">Moderate Risk</option>
              <option value="High Risk Indicator">High Risk</option>
            </select>
          </div>
          <div>
            <label className="pc-label">Reporting Period</label>
            <select
              className="pc-input py-2"
              value={filters.days}
              onChange={(e) => updateFilter('days', e.target.value)}
            >
              <option value="">All Records</option>
              <option value="30">Last 30 Days</option>
              <option value="60">Last 60 Days</option>
              <option value="90">Last 90 Days</option>
            </select>
          </div>
        </div>
        <button onClick={handleDownloadPdf} disabled={downloading} className="pc-btn-primary shrink-0">
          <FileDown size={16} />
          {downloading ? 'Generating PDF...' : 'Export PDF Report'}
        </button>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Filtered Personnel" value={s.total_personnel ?? 0} icon={Users} tone="blue" />
        <StatCard title="Avg Wellness Index" value={`${s.avg_wellness_score ?? 0}/100`} icon={HeartPulse} tone="green" />
        <StatCard title="Open Welfare Alerts" value={s.open_alerts ?? 0} icon={Bell} tone="amber" />
        <StatCard
          title="Active Model F1"
          value={data?.model_performance ? `${(data.model_performance.f1_weighted * 100).toFixed(1)}%` : '—'}
          subtitle={data?.model_performance?.algorithm_name || ''}
          icon={Activity}
          tone="softBlue"
        />
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <div className="pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Department-Wise Risk Indicators</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.department_stats || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="department" tick={{ fontSize: 10, fill: '#64748B' }} tickFormatter={(v) => v.split(' ')[0]} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="low_risk" name="Low Risk" stackId="a" fill="#52B788" />
                <Bar dataKey="moderate_risk" name="Moderate" stackId="a" fill="#F4B942" />
                <Bar dataKey="high_risk" name="High Risk" stackId="a" fill="#E57373" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Risk Category Share</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data?.risk_distribution || []} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={55} outerRadius={85}>
                  {(data?.risk_distribution || []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pc-card p-5 lg:col-span-2">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Monthly Wellness Index Trend</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.monthly_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Line type="monotone" dataKey="avg_wellness" name="Avg Wellness" stroke="#4A90E2" strokeWidth={3} dot={{ r: 4 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Key Findings & Department Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Key Findings</h3>
          <ul className="space-y-2.5 text-xs text-[#64748B]">
            {(data?.key_findings || []).map((f, i) => (
              <li key={i} className="rounded-xl bg-[#F0F7FF] border border-[#DCEEFF] p-3 text-[#243447]">
                {f}
              </li>
            ))}
          </ul>
        </div>
        <div className="lg:col-span-2 pc-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
              <tr className="text-left text-xs font-semibold text-[#357ABD]">
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Count</th>
                <th className="px-4 py-3">Avg Wellness</th>
                <th className="px-4 py-3">Avg Duty Hrs</th>
                <th className="px-4 py-3">Low / Mod / High</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(data?.department_stats || []).map((d) => (
                <tr key={d.department}>
                  <td className="px-4 py-3 font-medium text-[#243447] text-xs">{d.department}</td>
                  <td className="px-4 py-3 text-xs">{d.count}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-[#2E7D5B]">{d.avg_wellness}/100</td>
                  <td className="px-4 py-3 text-xs">{d.avg_duty_hours} hrs</td>
                  <td className="px-4 py-3 text-xs">{d.low_risk} / {d.moderate_risk} / {d.high_risk}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
