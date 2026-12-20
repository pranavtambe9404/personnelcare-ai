import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  BrainCircuit,
  CheckCircle2,
  Info,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import DashboardLayout from '../layouts/DashboardLayout';
import { DemoBanner, RiskBadge } from '../components/Badges';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const DEFAULT_FEATURES = {
  deployment_duration_months: 14,
  avg_daily_duty_hours: 11.2,
  night_shifts_per_month: 9,
  recent_leave_days: 5,
  transfer_frequency_2yr: 2,
  avg_rest_hours: 6.2,
  training_days_per_quarter: 8,
  wellness_survey_score: 48,
  sleep_quality_score: 2,
  fatigue_score: 4,
  workload_score: 4,
};

const FIELD_META = [
  { key: 'deployment_duration_months', label: 'Deployment Duration (months)', min: 0, max: 60, step: 1 },
  { key: 'avg_daily_duty_hours', label: 'Avg Daily Duty Hours', min: 4, max: 18, step: 0.5 },
  { key: 'night_shifts_per_month', label: 'Night Shifts / Month', min: 0, max: 31, step: 1 },
  { key: 'recent_leave_days', label: 'Recent Leave Days (90d)', min: 0, max: 60, step: 1 },
  { key: 'transfer_frequency_2yr', label: 'Transfers (Past 2 Yrs)', min: 0, max: 10, step: 1 },
  { key: 'avg_rest_hours', label: 'Avg Rest Period (hrs/day)', min: 2, max: 14, step: 0.5 },
  { key: 'training_days_per_quarter', label: 'Training Days / Quarter', min: 0, max: 60, step: 1 },
  { key: 'wellness_survey_score', label: 'Wellness Survey Score (10–100)', min: 10, max: 100, step: 1 },
  { key: 'sleep_quality_score', label: 'Sleep Quality (1=Poor, 5=Good)', min: 1, max: 5, step: 1 },
  { key: 'fatigue_score', label: 'Self-Reported Fatigue (1–5)', min: 1, max: 5, step: 1 },
  { key: 'workload_score', label: 'Workload Pressure (1–5)', min: 1, max: 5, step: 1 },
];

export default function AIPredictionsPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [tab, setTab] = useState('predict');
  const [personnelList, setPersonnelList] = useState([]);
  const [selectedPid, setSelectedPid] = useState('');
  const [features, setFeatures] = useState(DEFAULT_FEATURES);
  const [saveToDb, setSaveToDb] = useState(true);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [metrics, setMetrics] = useState(null);
  const [running, setRunning] = useState(false);
  const [retraining, setRetraining] = useState(false);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadAll = async () => {
    try {
      const [pRes, hRes, mRes] = await Promise.all([
        api.get('/personnel?per_page=100'),
        api.get('/predictions'),
        api.get('/ml/metrics'),
      ]);
      setPersonnelList(pRes.data.items || []);
      setHistory(hRes.data.items || []);
      setMetrics(mRes.data);
    } catch {
      // handled per section
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleSelectPersonnel = async (pid) => {
    setSelectedPid(pid);
    setError('');
    if (!pid) return;
    try {
      const res = await api.get(`/predictions/features/${pid}`);
      setFeatures(res.data.features);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load derived features.');
    }
  };

  const handlePredict = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setRunning(true);
    try {
      const payload = {
        features,
        personnel_id: selectedPid ? Number(selectedPid) : null,
        save_to_db: !!selectedPid && saveToDb,
        create_alert: true,
      };
      const res = await api.post('/predict', payload);
      setResult(res.data);
      if (res.data.saved) {
        setMsg(
          res.data.alert_created
            ? `Prediction saved & welfare alert ${res.data.alert_created.alert_code} created for human review.`
            : 'Prediction generated and saved to the database.'
        );
        const hRes = await api.get('/predictions');
        setHistory(hRes.data.items || []);
      }
    } catch (err) {
      setError(err?.response?.data?.error || 'Prediction failed.');
    } finally {
      setRunning(false);
    }
  };

  const handleRetrain = async () => {
    setRetraining(true);
    setMsg('');
    try {
      const res = await api.post('/ml/retrain');
      setMetrics(res.data);
      setMsg(`Model retrained successfully. Selected: ${res.data.selected_model} (${res.data.version_tag})`);
    } catch (err) {
      setError(err?.response?.data?.error || 'Model retraining failed.');
    } finally {
      setRetraining(false);
    }
  };

  const importanceData = metrics?.selected_metrics?.feature_importances
    ? Object.entries(metrics.selected_metrics.feature_importances).map(([k, v]) => ({
        name: k.replace(/_/g, ' '),
        importance: Number((v * 100).toFixed(1)),
      }))
    : [];

  return (
    <DashboardLayout
      title="AI Predictive Stress Monitoring"
      subtitle="Real Scikit-learn inference, explainable factor contributions, and model comparison"
    >
      <DemoBanner text="Model trained on a synthetic academic dataset (2,200 simulated records). Probabilities are NOT clinically validated diagnostic probabilities." />

      {/* Tabs */}
      <div className="mb-5 flex flex-wrap gap-2">
        {[
          { id: 'predict', label: 'Run Risk Prediction' },
          { id: 'history', label: `Prediction History (${history.length})` },
          { id: 'models', label: 'Model Comparison & Metrics' },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
              tab === t.id
                ? 'bg-[#4A90E2] text-white shadow-soft'
                : 'bg-white border border-[#E2E8F0] text-[#64748B] hover:bg-[#F0F7FF]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {msg && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-[#D8F3E8] bg-[#E8F5EE] px-4 py-2.5 text-sm text-[#2E7D5B]">
          <CheckCircle2 size={16} />
          <span>{msg}</span>
        </div>
      )}
      {error && (
        <div className="mb-4 rounded-xl border border-[#F8CCCC] bg-[#FDECEC] px-4 py-2.5 text-sm text-[#B84545]">
          {error}
        </div>
      )}

      {/* TAB 1: Run Prediction */}
      {tab === 'predict' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          <form onSubmit={handlePredict} className="xl:col-span-7 pc-card p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-bold text-[#243447]">Input Operational &amp; Wellness Features</h3>
                <p className="text-xs text-[#64748B]">Protected attributes (gender, age) are strictly excluded.</p>
              </div>
              <span className="pc-badge-blue">{metrics?.selected_model || 'Loading...'}</span>
            </div>

            <div className="mb-5 rounded-xl border border-[#DCEEFF] bg-[#F0F7FF] p-3.5">
              <label className="pc-label text-[#357ABD]">Load Live Features From Personnel Record (optional)</label>
              <select
                value={selectedPid}
                onChange={(e) => handleSelectPersonnel(e.target.value)}
                className="pc-input"
              >
                <option value="">Manual What-If Simulation (no record linked)</option>
                {personnelList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.personnel_code} — {p.full_name} ({p.department})
                  </option>
                ))}
              </select>
              {selectedPid && (
                <label className="mt-2.5 inline-flex items-center gap-2 text-xs text-[#357ABD]">
                  <input type="checkbox" checked={saveToDb} onChange={(e) => setSaveToDb(e.target.checked)} />
                  Save prediction result to database &amp; raise confidential alert if concerning
                </label>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {FIELD_META.map((f) => (
                <div key={f.key}>
                  <label className="pc-label">{f.label}</label>
                  <input
                    type="number"
                    min={f.min}
                    max={f.max}
                    step={f.step}
                    required
                    value={features[f.key] ?? ''}
                    onChange={(e) =>
                      setFeatures({ ...features, [f.key]: Number(e.target.value) })
                    }
                    className="pc-input"
                  />
                </div>
              ))}
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setFeatures(DEFAULT_FEATURES)}
                className="pc-btn-outline"
              >
                Reset Inputs
              </button>
              <button type="submit" disabled={running} className="pc-btn-primary">
                <BrainCircuit size={16} />
                {running ? 'Analyzing...' : 'Generate Risk Indicator'}
              </button>
            </div>
          </form>

          {/* Prediction Result Panel */}
          <div className="xl:col-span-5 space-y-5">
            {!result ? (
              <div className="pc-card p-8 text-center flex flex-col items-center justify-center min-h-[340px]">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#DCEEFF] text-[#357ABD] mb-4">
                  <Sparkles size={26} />
                </div>
                <h3 className="text-base font-bold text-[#243447]">Ready for Inference</h3>
                <p className="mt-2 text-xs text-[#64748B] max-w-xs leading-relaxed">
                  Select a personnel record or enter custom workload/survey values and click{' '}
                  <b>Generate Risk Indicator</b> to invoke <code>POST /api/predict</code>.
                </p>
              </div>
            ) : (
              <>
                <div className="pc-card p-6">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">
                        Predicted Category
                      </p>
                      <div className="mt-2">
                        <RiskBadge category={result.risk_category} />
                      </div>
                      <p className="mt-2 text-[11px] text-[#94A3B8]">
                        {result.algorithm_name} · Version {result.model_version}
                      </p>
                    </div>
                  </div>

                  {/* Probabilities */}
                  <div className="mt-5 space-y-3">
                    {[
                      { label: 'Low Risk Indicator', color: 'bg-[#52B788]' },
                      { label: 'Moderate Risk Indicator', color: 'bg-[#F4B942]' },
                      { label: 'High Risk Indicator', color: 'bg-[#E57373]' },
                    ].map((row) => {
                      const pct = Math.round((result.probabilities?.[row.label] || 0) * 100);
                      return (
                        <div key={row.label}>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="font-medium text-[#243447]">{row.label}</span>
                            <span className="font-bold text-[#243447]">{pct}%</span>
                          </div>
                          <div className="h-2.5 w-full rounded-full bg-[#F1F5F9] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${row.color} transition-all duration-300`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <p className="mt-4 flex items-start gap-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-2.5 text-[11px] text-[#64748B]">
                    <Info size={14} className="shrink-0 mt-0.5 text-[#4A90E2]" />
                    <span>{result.disclaimer}</span>
                  </p>
                </div>

                {/* Contributing Factors (Explainable AI) */}
                <div className="pc-card p-5">
                  <h4 className="text-sm font-bold text-[#243447] mb-3">
                    Key Contributing Factors (Explainable AI)
                  </h4>
                  <div className="space-y-2.5">
                    {(result.contributing_factors || []).map((cf) => (
                      <div
                        key={cf.feature}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] px-3 py-2 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[#243447]">{cf.label}</p>
                          <p className="text-[11px] text-[#94A3B8]">
                            Input: {cf.value} (median: {cf.baseline_median})
                          </p>
                        </div>
                        <span
                          className={
                            cf.effect === 'Increases Indicator'
                              ? 'pc-badge-high'
                              : cf.effect === 'Protective Factor'
                              ? 'pc-badge-low'
                              : 'pc-badge-blue'
                          }
                        >
                          {cf.effect}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Supportive Recommendations */}
                <div className="pc-card p-5 bg-[#E8F5EE]/50 border-[#D8F3E8]">
                  <h4 className="text-sm font-bold text-[#2E7D5B] mb-3">
                    Welfare Support Recommendations (Non-Diagnostic)
                  </h4>
                  <div className="space-y-2.5">
                    {(result.recommendations || []).map((rec, i) => (
                      <div key={i} className="rounded-xl bg-white border border-[#D8F3E8] p-3">
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-[#52B788]">
                          {rec.category}
                        </p>
                        <p className="text-xs font-bold text-[#243447] mt-0.5">{rec.title}</p>
                        <p className="text-xs text-[#64748B] mt-1">{rec.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: History */}
      {tab === 'history' && (
        <div className="pc-card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
              <tr className="text-left text-xs font-semibold text-[#357ABD]">
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5">Personnel</th>
                <th className="px-4 py-3.5">Department</th>
                <th className="px-4 py-3.5">Risk Indicator</th>
                <th className="px-4 py-3.5">Low / Mod / High</th>
                <th className="px-4 py-3.5">Model Version</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {history.map((h) => (
                <tr key={h.id} className="hover:bg-[#F8FAFC]">
                  <td className="px-4 py-3 text-xs text-[#64748B] whitespace-nowrap">
                    {new Date(h.predicted_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#243447]">{h.personnel_name}</p>
                    <p className="text-xs text-[#94A3B8]">{h.personnel_code}</p>
                  </td>
                  <td className="px-4 py-3 text-xs text-[#64748B]">{h.department}</td>
                  <td className="px-4 py-3"><RiskBadge category={h.risk_category} /></td>
                  <td className="px-4 py-3 text-xs text-[#243447] font-medium">
                    {(h.probabilities['Low Risk Indicator'] * 100).toFixed(0)}% /{' '}
                    {(h.probabilities['Moderate Risk Indicator'] * 100).toFixed(0)}% /{' '}
                    {(h.probabilities['High Risk Indicator'] * 100).toFixed(0)}%
                  </td>
                  <td className="px-4 py-3 text-xs text-[#94A3B8]">{h.model_version_tag}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: Model Comparison & Metrics */}
      {tab === 'models' && metrics && (
        <div className="space-y-5">
          <div className="pc-card p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#52B788]">ACTIVE SELECTED MODEL</p>
              <h3 className="text-xl font-bold text-[#243447] mt-0.5">{metrics.selected_model}</h3>
              <p className="text-xs text-[#64748B] mt-1">
                Dataset: {metrics.dataset_summary.clean_rows} clean synthetic rows (
                {metrics.dataset_summary.duplicates_removed} duplicates removed,{' '}
                {metrics.dataset_summary.missing_values_imputed} missing cells imputed) · Split:{' '}
                {metrics.dataset_summary.train_rows} train / {metrics.dataset_summary.test_rows} test
              </p>
            </div>
            {isAdmin && (
              <button onClick={handleRetrain} disabled={retraining} className="pc-btn-secondary">
                <RefreshCw size={16} className={retraining ? 'animate-spin' : ''} />
                {retraining ? 'Retraining...' : 'Retrain & Re-Evaluate'}
              </button>
            )}
          </div>

          {/* Comparison Table */}
          <div className="pc-card overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#F0F7FF] border-b border-[#E2E8F0]">
                <tr className="text-left text-xs font-semibold text-[#357ABD]">
                  <th className="px-4 py-3.5">Algorithm</th>
                  <th className="px-4 py-3.5">Accuracy</th>
                  <th className="px-4 py-3.5">Precision (W)</th>
                  <th className="px-4 py-3.5">Recall (W)</th>
                  <th className="px-4 py-3.5">F1-Score (W)</th>
                  <th className="px-4 py-3.5">5-Fold CV Acc</th>
                  <th className="px-4 py-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {(metrics.models_comparison || []).map((m) => (
                  <tr key={m.algorithm_name}>
                    <td className="px-4 py-3.5 font-semibold text-[#243447]">{m.algorithm_name}</td>
                    <td className="px-4 py-3.5">{(m.accuracy * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(m.precision_weighted * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(m.recall_weighted * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5 font-bold text-[#357ABD]">{(m.f1_weighted * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">{(m.cv_mean_accuracy * 100).toFixed(2)}%</td>
                    <td className="px-4 py-3.5">
                      {m.algorithm_name === metrics.selected_model ? (
                        <span className="pc-badge-low">Selected</span>
                      ) : (
                        <span className="pc-badge-blue">Baseline</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Feature Importance Chart */}
            <div className="pc-card p-5">
              <h4 className="text-sm font-bold text-[#243447] mb-1">Global Feature Importance (%)</h4>
              <p className="text-xs text-[#64748B] mb-4">Relative contribution in {metrics.selected_model}</p>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={importanceData} layout="vertical" margin={{ left: 30 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                    <XAxis type="number" tick={{ fontSize: 11, fill: '#64748B' }} />
                    <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 10, fill: '#243447' }} />
                    <Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #E2E8F0' }} />
                    <Bar dataKey="importance" name="Importance %" radius={[0, 6, 6, 0]}>
                      {importanceData.map((_, i) => (
                        <Cell key={i} fill={i % 2 === 0 ? '#4A90E2' : '#52B788'} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Confusion Matrix */}
            <div className="pc-card p-5">
              <h4 className="text-sm font-bold text-[#243447] mb-1">Confusion Matrix (Hold-Out Test Set)</h4>
              <p className="text-xs text-[#64748B] mb-4">Actual rows vs. predicted columns</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-center border-collapse">
                  <thead>
                    <tr>
                      <th className="p-2 text-left text-[#64748B]">Actual \ Pred</th>
                      {metrics.selected_metrics.labels.map((l) => (
                        <th key={l} className="p-2 font-semibold text-[#357ABD]">
                          {l.replace(' Indicator', '')}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.selected_metrics.confusion_matrix.map((row, rIdx) => (
                      <tr key={rIdx}>
                        <td className="p-2 text-left font-semibold text-[#243447]">
                          {metrics.selected_metrics.labels[rIdx].replace(' Indicator', '')}
                        </td>
                        {row.map((val, cIdx) => (
                          <td
                            key={cIdx}
                            className={`p-4 border border-white rounded-lg font-bold text-sm ${
                              rIdx === cIdx
                                ? 'bg-[#E8F5EE] text-[#2E7D5B]'
                                : val > 0
                                ? 'bg-[#F0F7FF] text-[#357ABD]'
                                : 'bg-[#F8FAFC] text-[#94A3B8]'
                            }`}
                          >
                            {val}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
