export function RiskBadge({ category }) {
  if (!category || category === 'Not Assessed') {
    return (
      <span className="inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-medium text-[#64748B]">
        Not Assessed
      </span>
    );
  }
  if (category.includes('High')) {
    return (
      <span className="pc-badge-high">
        <span className="h-1.5 w-1.5 rounded-full bg-[#E57373]" />
        High Risk Indicator
      </span>
    );
  }
  if (category.includes('Moderate')) {
    return (
      <span className="pc-badge-mod">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F4B942]" />
        Moderate Risk
      </span>
    );
  }
  return (
    <span className="pc-badge-low">
      <span className="h-1.5 w-1.5 rounded-full bg-[#52B788]" />
      Low Risk Indicator
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    Active: 'pc-badge-low',
    Resolved: 'pc-badge-low',
    Completed: 'pc-badge-low',
    Approved: 'pc-badge-low',
    'Under Review': 'pc-badge-blue',
    'Follow-up Scheduled': 'pc-badge-mod',
    'On Leave': 'pc-badge-mod',
    Pending: 'pc-badge-mod',
    'In Training': 'pc-badge-blue',
    Scheduled: 'pc-badge-blue',
    New: 'pc-badge-high',
    Inactive: 'inline-flex items-center rounded-full bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#64748B]',
  };
  return <span className={map[status] || 'pc-badge-blue'}>{status}</span>;
}

export function DemoBanner({ text }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#DCEEFF] bg-[#F0F7FF] px-4 py-2.5 text-xs text-[#357ABD]">
      <div className="flex items-center gap-2">
        <span className="inline-flex h-2 w-2 rounded-full bg-[#4A90E2]" />
        <span className="font-semibold">DEMO DATA &amp; ACADEMIC PROTOTYPE:</span>
        <span className="text-[#4E6B8A]">
          {text ||
            'All personnel records, surveys, and ML outputs are synthetic academic demonstrations — non-diagnostic decision support only.'}
        </span>
      </div>
      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#357ABD] border border-[#DCEEFF]">
        Synthetic Dataset
      </span>
    </div>
  );
}

export function RoleBadge({ role }) {
  const labels = {
    admin: { text: 'Administrator', cls: 'pc-badge-blue' },
    welfare_officer: { text: 'Welfare Officer', cls: 'pc-badge-low' },
    personnel: { text: 'Personnel', cls: 'pc-badge-mod' },
  };
  const cfg = labels[role] || { text: role, cls: 'pc-badge-blue' };
  return <span className={cfg.cls}>{cfg.text}</span>;
}
