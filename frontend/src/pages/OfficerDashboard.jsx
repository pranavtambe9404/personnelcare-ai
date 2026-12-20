import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, ArrowRight, Bell, CheckCircle2, Users } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatCard from '../components/StatCard';
import { DemoBanner, RiskBadge, StatusBadge } from '../components/Badges';
import api from '../services/api';

const PIE_COLORS = ['#52B788', '#F4B942', '#E57373'];

export default function OfficerDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard/officer').then((r) => setData(r.data));
  }, []);

  const s = data?.summary || {};

  return (
    <DashboardLayout
      title="Welfare Officer Dashboard"
      subtitle="Assigned personnel welfare review queue, workload trends, and follow-up progress"
    >
      <DemoBanner />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard title="Assigned Personnel" value={s.total_personnel ?? 0} icon={Users} tone="blue" />
        <StatCard title="Requiring Review" value={s.requiring_welfare_review ?? 0} icon={AlertTriangle} tone="rose" />
        <StatCard title="Open Alerts" value={s.open_alerts ?? 0} icon={Bell} tone="amber" />
        <StatCard title="Resolved Follow-ups" value={s.resolved_alerts ?? 0} icon={CheckCircle2} tone="green" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        <div className="pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Assigned Risk Distribution</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={data?.risk_distribution || []} dataKey="value" nameKey="name" cx="50%" cy="48%" innerRadius={50} outerRadius={80}>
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

        <div className="pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-3">Follow-Up Status</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.alert_status || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis dataKey="status" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Bar dataKey="count" name="Cases" radius={[8, 8, 0, 0]}>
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

      <div className="pc-card p-5">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold text-[#243447]">Assigned Welfare Alerts</h3>
          <button
            onClick={() => navigate('/officer/alerts')}
            className="text-xs font-semibold text-[#4A90E2] inline-flex items-center gap-1"
          >
            Manage Queue <ArrowRight size={14} />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-[#E2E8F0] text-left text-xs font-semibold text-[#64748B]">
              <tr>
                <th className="py-2.5 pr-3">Alert</th>
                <th className="py-2.5 pr-3">Personnel</th>
                <th className="py-2.5 pr-3">Indicator</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5">Follow-ups</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {(data?.recent_alerts || []).map((al) => (
                <tr key={al.id}>
                  <td className="py-3 pr-3 font-semibold text-[#357ABD] text-xs">{al.alert_code}</td>
                  <td className="py-3 pr-3 text-xs font-medium text-[#243447]">{al.personnel_name}</td>
                  <td className="py-3 pr-3"><RiskBadge category={al.risk_category} /></td>
                  <td className="py-3 pr-3"><StatusBadge status={al.status} /></td>
                  <td className="py-3 text-xs text-[#64748B]">{al.followup_count}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </DashboardLayout>
  );
}
