import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, CheckCircle2, ClipboardCheck, HeartPulse, Lock, Shield, User } from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import StatCard from '../components/StatCard';
import { DemoBanner, StatusBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

/* -------------------- Admin / Officer Wellness Monitoring -------------------- */
export function WellnessMonitoringPage() {
  const [items, setItems] = useState([]);
  const [privacyNote, setPrivacyNote] = useState('');

  useEffect(() => {
    api.get('/wellness/surveys').then((res) => {
      setItems(res.data.items || []);
      setPrivacyNote(res.data.privacy_note || '');
    });
  }, []);

  return (
    <DashboardLayout
      title="Wellness Monitoring"
      subtitle="Voluntary wellness survey submissions with privacy protections"
    >
      <DemoBanner text={privacyNote || 'Sensitive free-text survey comments are restricted by role permissions.'} />
      <div className="pc-card overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
            <tr className="text-left text-xs font-semibold text-[#357ABD]">
              <th className="px-4 py-3.5">Survey ID</th>
              <th className="px-4 py-3.5">Personnel</th>
              <th className="px-4 py-3.5">Department</th>
              <th className="px-4 py-3.5">Submitted</th>
              <th className="px-4 py-3.5">Wellness Score</th>
              <th className="px-4 py-3.5">Self-Reported Level</th>
              <th className="px-4 py-3.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {items.map((s) => (
              <tr key={s.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-semibold text-[#357ABD] text-xs">{s.survey_code}</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-[#243447] text-xs">{s.personnel_name}</p>
                  <p className="text-[11px] text-[#94A3B8]">{s.personnel_code}</p>
                </td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{s.department}</td>
                <td className="px-4 py-3 text-xs text-[#64748B]">{new Date(s.submitted_at).toLocaleDateString()}</td>
                <td className="px-4 py-3 text-xs font-bold text-[#243447]">{s.overall_wellness_score}/100</td>
                <td className="px-4 py-3">
                  <span
                    className={
                      s.stress_indicator_level === 'Low'
                        ? 'pc-badge-low'
                        : s.stress_indicator_level === 'Moderate'
                        ? 'pc-badge-mod'
                        : 'pc-badge-high'
                    }
                  >
                    {s.stress_indicator_level} Strain
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-[#94A3B8] max-w-xs">
                  {s.optional_comment ? (
                    s.optional_comment
                  ) : (
                    <span className="inline-flex items-center gap-1 italic">
                      <Lock size={12} /> Masked for privacy
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </DashboardLayout>
  );
}

/* -------------------- Personnel: My Dashboard -------------------- */
export function PersonnelDashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get('/dashboard/personnel').then((r) => setData(r.data));
  }, []);

  const s = data?.summary || {};

  return (
    <DashboardLayout
      title="My Wellness Dashboard"
      subtitle="Private overview of your voluntary wellness assessments and support resources"
    >
      <DemoBanner text="Your survey responses are private and confidential. Scores are self-reported indicators and not medical diagnoses." />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          title="Assessments Submitted"
          value={s.surveys_submitted ?? 0}
          icon={ClipboardCheck}
          tone="blue"
        />
        <StatCard
          title="Latest Wellness Score"
          value={s.latest_score != null ? `${s.latest_score}/100` : '—'}
          subtitle="Higher = more balanced"
          icon={HeartPulse}
          tone="green"
        />
        <StatCard
          title="Average Score"
          value={s.average_score != null ? `${s.average_score}/100` : '—'}
          icon={Shield}
          tone="softBlue"
        />
        <StatCard
          title="Deployment Duration"
          value={`${s.deployment_duration_months ?? 0} mos`}
          subtitle={s.employment_status || 'Active'}
          icon={User}
          tone="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 pc-card p-5">
          <h3 className="text-sm font-bold text-[#243447] mb-1">My Self-Reported Wellness Trend</h3>
          <p className="text-xs text-[#64748B] mb-4">Your personal assessment history over time</p>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data?.wellness_trend || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748B' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                <Line type="monotone" dataKey="score" name="Wellness Score" stroke="#52B788" strokeWidth={3} dot={{ r: 5 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="pc-card p-5 flex flex-col justify-between bg-[#F0F7FF] border-[#DCEEFF]">
          <div>
            <h3 className="text-base font-bold text-[#243447]">Quick Check-In</h3>
            <p className="mt-2 text-xs text-[#64748B] leading-relaxed">
              Take 2 minutes to complete a voluntary wellness survey. Skipping any sensitive question is always permitted.
            </p>
          </div>
          <div className="mt-6 space-y-2.5">
            <button onClick={() => navigate('/personnel/assessment')} className="pc-btn-primary w-full">
              <ClipboardCheck size={16} /> Start Wellness Assessment
            </button>
            <button onClick={() => navigate('/personnel/resources')} className="pc-btn-secondary w-full">
              <BookOpen size={16} /> View Wellness Resources
            </button>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

/* -------------------- Personnel: Voluntary Assessment -------------------- */
export function PersonnelAssessmentPage() {
  const navigate = useNavigate();
  const [questions, setQuestions] = useState([]);
  const [disclaimer, setDisclaimer] = useState('');
  const [answers, setAnswers] = useState({});
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/wellness/questions').then((r) => {
      setQuestions(r.data.questions || []);
      setDisclaimer(r.data.disclaimer || '');
    });
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await api.post('/wellness/submit', {
        answers,
        optional_comment: comment,
      });
      setSubmitted(res.data.survey);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not submit survey.');
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <DashboardLayout title="Wellness Assessment Submitted" subtitle="Thank you for checking in">
        <div className="pc-card max-w-xl mx-auto p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E8F5EE] text-[#2E7D5B] mb-4">
            <CheckCircle2 size={28} />
          </div>
          <h3 className="text-xl font-bold text-[#243447]">Assessment Recorded Confidentially</h3>
          <p className="mt-2 text-sm text-[#64748B]">
            Reference ID: <b>{submitted.survey_code}</b>
          </p>
          <div className="mt-6 rounded-2xl bg-[#F0F7FF] border border-[#DCEEFF] p-5">
            <p className="text-xs font-semibold text-[#357ABD]">Self-Reported Wellness Index</p>
            <p className="text-3xl font-extrabold text-[#243447] mt-1">
              {submitted.overall_wellness_score} / 100
            </p>
            <p className="text-xs text-[#64748B] mt-2">
              This score is a self-reported reflection indicator and not a medical diagnosis.
            </p>
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <button onClick={() => navigate('/personnel/history')} className="pc-btn-primary">
              View Assessment History
            </button>
            <button onClick={() => navigate('/personnel/resources')} className="pc-btn-secondary">
              Wellness Resources
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Voluntary Wellness Assessment"
      subtitle="Confidential 5-point self-check questionnaire — you may skip any sensitive question"
    >
      <DemoBanner text={disclaimer} />
      {error && (
        <div className="mb-4 rounded-xl bg-[#FDECEC] border border-[#F8CCCC] px-4 py-2.5 text-sm text-[#B84545]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 max-w-3xl">
        {questions.map((q, idx) => (
          <div key={q.key} className="pc-card p-5">
            <p className="text-sm font-semibold text-[#243447]">
              {idx + 1}. {q.text}
            </p>
            <div className="mt-3 grid grid-cols-5 gap-2">
              {[1, 2, 3, 4, 5].map((score) => {
                const selected = answers[q.key] === score;
                return (
                  <button
                    key={score}
                    type="button"
                    onClick={() => setAnswers({ ...answers, [q.key]: score })}
                    className={`rounded-xl border py-2.5 text-sm font-semibold transition ${
                      selected
                        ? 'bg-[#4A90E2] border-[#4A90E2] text-white shadow-sm'
                        : 'bg-white border-[#E2E8F0] text-[#64748B] hover:bg-[#F0F7FF]'
                    }`}
                  >
                    {score}
                  </button>
                );
              })}
            </div>
            <div className="mt-1.5 flex justify-between text-[11px] text-[#94A3B8]">
              <span>1 = {q.low_label}</span>
              <span>3 = Moderate</span>
              <span>5 = {q.high_label}</span>
            </div>
          </div>
        ))}

        <div className="pc-card p-5">
          <label className="pc-label">Optional Private Reflection (only visible to authorized Welfare Officer)</label>
          <textarea
            rows={3}
            className="pc-input"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="Share anything optional you would like noted for supportive welfare follow-up..."
          />
        </div>

        <div className="flex justify-end gap-3">
          <button type="button" onClick={() => setAnswers({})} className="pc-btn-outline">Clear</button>
          <button type="submit" disabled={submitting} className="pc-btn-primary">
            {submitting ? 'Submitting...' : 'Submit Confidential Assessment'}
          </button>
        </div>
      </form>
    </DashboardLayout>
  );
}

/* -------------------- Personnel: Assessment History -------------------- */
export function PersonnelHistoryPage() {
  const [items, setItems] = useState([]);
  useEffect(() => {
    api.get('/wellness/my-history').then((r) => setItems(r.data.items || []));
  }, []);

  return (
    <DashboardLayout
      title="My Assessment History"
      subtitle="Review only your own submitted voluntary wellness assessments"
    >
      <DemoBanner text="Strict privacy enforced: you can only view your own historical submissions." />
      <div className="space-y-4">
        {items.length === 0 ? (
          <div className="pc-card p-8 text-center text-sm text-[#94A3B8]">No assessments submitted yet.</div>
        ) : (
          items.map((s) => (
            <div key={s.id} className="pc-card p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div>
                  <span className="font-bold text-sm text-[#357ABD]">{s.survey_code}</span>
                  <span className="ml-3 text-xs text-[#94A3B8]">{new Date(s.submitted_at).toLocaleString()}</span>
                </div>
                <span className="pc-badge-low">Wellness Score: {s.overall_wellness_score}/100</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {(s.responses || []).map((r) => (
                  <div key={r.id} className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-2 text-xs">
                    <p className="text-[#64748B] truncate">{r.question_key.replace(/_/g, ' ')}</p>
                    <p className="font-bold text-[#243447] mt-0.5">{r.score} / 5</p>
                  </div>
                ))}
              </div>
            </div>
          ))
        )}
      </div>
    </DashboardLayout>
  );
}

/* -------------------- Personnel: Wellness Resources -------------------- */
export function PersonnelResourcesPage() {
  const [resources, setResources] = useState([]);
  useEffect(() => {
    api.get('/wellness/resources').then((r) => setResources(r.data.resources || []));
  }, []);

  return (
    <DashboardLayout
      title="Wellness & Support Resources"
      subtitle="General recovery guidance and confidential welfare support channels"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {resources.map((r, i) => (
          <div key={i} className="pc-card p-5 flex flex-col justify-between">
            <div>
              <span className="pc-badge-low mb-3">{r.category}</span>
              <h3 className="text-base font-bold text-[#243447]">{r.title}</h3>
              <p className="mt-2 text-xs text-[#64748B] leading-relaxed">{r.summary}</p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#E2E8F0] text-[11px] font-semibold text-[#357ABD]">
              {r.tag}
            </div>
          </div>
        ))}
      </div>
    </DashboardLayout>
  );
}

/* -------------------- Profile Page (Personnel & Officer) -------------------- */
export function ProfilePage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState(null);
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    api.get('/personnel/me').then((r) => {
      setProfile(r.data.personnel);
      if (r.data.personnel) {
        setPhone(r.data.personnel.contact_phone || '');
        setEmail(r.data.personnel.contact_email || '');
      }
    });
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    const res = await api.put('/personnel/me', { contact_phone: phone, contact_email: email });
    setProfile(res.data.personnel);
    setMsg('Permitted contact information updated.');
  };

  return (
    <DashboardLayout title="My Profile" subtitle="View your account details and update permitted contact fields">
      {msg && (
        <div className="mb-4 rounded-xl bg-[#E8F5EE] border border-[#D8F3E8] px-4 py-2.5 text-sm text-[#2E7D5B] max-w-2xl">
          {msg}
        </div>
      )}
      <div className="pc-card max-w-2xl p-6 space-y-5">
        <div className="flex items-center gap-4 pb-4 border-b border-[#E2E8F0]">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCEEFF] text-[#357ABD]">
            <User size={26} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#243447]">{user?.full_name}</h3>
            <p className="text-xs text-[#64748B]">{user?.email} · @{user?.username}</p>
          </div>
        </div>

        {profile ? (
          <>
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-xs text-[#94A3B8]">Personnel ID</p><p className="font-semibold">{profile.personnel_code}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Department</p><p className="font-semibold">{profile.department}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Designation</p><p className="font-semibold">{profile.designation}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Status</p><StatusBadge status={profile.employment_status} /></div>
              <div><p className="text-xs text-[#94A3B8]">Location</p><p className="font-semibold">{profile.current_location}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Assigned Officer</p><p className="font-semibold">{profile.assigned_officer_name || '—'}</p></div>
            </div>
            <form onSubmit={handleSave} className="pt-4 border-t border-[#E2E8F0] space-y-3">
              <p className="text-xs font-bold text-[#243447]">Update Permitted Contact Information</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="pc-label">Contact Email</label>
                  <input className="pc-input" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label className="pc-label">Contact Phone</label>
                  <input className="pc-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <button type="submit" className="pc-btn-primary">Save Contact Details</button>
            </form>
          </>
        ) : (
          <p className="text-sm text-[#64748B]">
            Account role: <b>{user?.role}</b>. Authorized welfare officer workspace active.
          </p>
        )}
      </div>
    </DashboardLayout>
  );
}
