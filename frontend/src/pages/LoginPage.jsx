import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HeartPulse, Lock, ShieldCheck, User, Users, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const DEMO_ACCOUNTS = [
  {
    role: 'Administrator',
    username: 'admin',
    hint: 'Full dashboard, ML & reports',
    icon: ShieldCheck,
    bg: 'bg-[#F0F7FF] border-[#DCEEFF] text-[#357ABD]',
  },
  {
    role: 'Welfare Officer',
    username: 'officer',
    hint: 'Assigned cases & follow-ups',
    icon: Users,
    bg: 'bg-[#E8F5EE] border-[#D8F3E8] text-[#2E7D5B]',
  },
  {
    role: 'Personnel',
    username: 'personnel',
    hint: 'Wellness survey & history',
    icon: User,
    bg: 'bg-[#FFF7E6] border-[#FDE8BD] text-[#B47A0E]',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await login(username.trim(), password);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'welfare_officer') navigate('/officer');
      else navigate('/personnel');
    } catch (err) {
      setError(err?.response?.data?.error || 'Unable to sign in. Please verify your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const selectDemoRole = (u) => {
    setUsername(u);
    setError('');
  };

  return (
    <div className="relative min-h-screen overflow-hidden bg-white flex items-center justify-center p-4 sm:p-6">
      {/* Subtle Light Blue & Mint Green Decorative Shapes */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[#DCEEFF]/65 blur-2xl" />
      <div className="pointer-events-none absolute top-1/4 -right-28 h-96 w-96 rounded-full bg-[#D8F3E8]/70 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#F0F7FF] blur-2xl" />

      <div className="relative z-10 w-full max-w-5xl grid lg:grid-cols-2 gap-8 items-center">
        {/* Left Branding Panel */}
        <div className="hidden lg:block pr-6">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#E8F5EE] border border-[#D8F3E8] px-3.5 py-1.5 text-xs font-semibold text-[#2E7D5B] mb-6">
            <HeartPulse className="h-4 w-4" />
            Academic Decision-Support Prototype
          </div>
          <h1 className="text-4xl font-extrabold tracking-tight text-[#243447] leading-tight">
            PersonnelCare <span className="text-[#4A90E2]">AI</span>
          </h1>
          <p className="mt-4 text-base text-[#64748B] leading-relaxed">
            Predictive Personnel Stress and Welfare Monitoring System for Uniformed Forces. Supporting
            proactive, confidential, and human-centered welfare care through voluntary wellness surveys
            and explainable machine learning indicators.
          </p>

          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#F0F7FF] border border-[#DCEEFF] p-4">
              <p className="text-xs font-semibold text-[#357ABD]">Explainable ML</p>
              <p className="mt-1 text-sm font-medium text-[#243447]">
                Random Forest vs. Logistic Regression comparison
              </p>
            </div>
            <div className="rounded-2xl bg-[#E8F5EE] border border-[#D8F3E8] p-4">
              <p className="text-xs font-semibold text-[#2E7D5B]">Privacy First</p>
              <p className="mt-1 text-sm font-medium text-[#243447]">
                Role-based access &amp; non-diagnostic guidance
              </p>
            </div>
          </div>

          <p className="mt-8 text-xs text-[#94A3B8] leading-relaxed">
            Note: This system uses 100% synthetic demonstration data for final-year academic evaluation.
            It does not diagnose medical conditions or make automated employment decisions.
          </p>
        </div>

        {/* Right Login Card */}
        <div className="pc-card p-7 sm:p-9 bg-white/95 backdrop-blur-sm shadow-card">
          <div className="flex items-center gap-3 mb-6 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#DCEEFF] text-[#357ABD]">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#243447]">
                PersonnelCare <span className="text-[#4A90E2]">AI</span>
              </h1>
              <p className="text-xs text-[#52B788] font-medium">Welfare Monitoring Portal</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold text-[#243447]">Welcome back</h2>
          <p className="mt-1 text-sm text-[#64748B]">
            Sign in to access your authorized welfare monitoring workspace.
          </p>

          {error && (
            <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-[#F8CCCC] bg-[#FDECEC] px-3.5 py-3 text-sm text-[#B84545]">
              <AlertCircle className="h-4.5 w-4.5 shrink-0 mt-0.5" size={18} />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="pc-label" htmlFor="username">
                Username or Email
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
                <input
                  id="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Enter username (e.g. admin)"
                  className="pc-input pl-10"
                />
              </div>
            </div>

            <div>
              <label className="pc-label" htmlFor="password">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#94A3B8]" />
                <input
                  id="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="pc-input pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="pc-btn-primary w-full py-3">
              {submitting ? 'Signing in...' : 'Sign In Securely'}
            </button>
          </form>

          {/* Local Demo Role Shortcuts (fills username only; passwords documented in README) */}
          <div className="mt-7 pt-6 border-t border-[#E2E8F0]">
            <p className="text-xs font-semibold text-[#64748B] mb-3">
              Select a demo account username (see README.md for local demo passwords):
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                return (
                  <button
                    key={acc.username}
                    type="button"
                    onClick={() => selectDemoRole(acc.username)}
                    className={`rounded-xl border px-3 py-2.5 text-left transition hover:opacity-90 ${acc.bg}`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold">
                      <Icon size={14} />
                      <span>{acc.role}</span>
                    </div>
                    <p className="mt-0.5 text-[11px] opacity-80">@{acc.username}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
