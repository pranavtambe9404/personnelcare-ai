export default function StatCard({ title, value, subtitle, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: {
      card: 'bg-white border-[#E2E8F0]',
      iconBg: 'bg-[#DCEEFF] text-[#357ABD]',
      val: 'text-[#243447]',
    },
    green: {
      card: 'bg-white border-[#E2E8F0]',
      iconBg: 'bg-[#E8F5EE] text-[#2E7D5B]',
      val: 'text-[#243447]',
    },
    amber: {
      card: 'bg-white border-[#E2E8F0]',
      iconBg: 'bg-[#FFF7E6] text-[#B47A0E]',
      val: 'text-[#243447]',
    },
    rose: {
      card: 'bg-white border-[#E2E8F0]',
      iconBg: 'bg-[#FDECEC] text-[#B84545]',
      val: 'text-[#243447]',
    },
    softBlue: {
      card: 'bg-[#F0F7FF] border-[#DCEEFF]',
      iconBg: 'bg-white text-[#4A90E2]',
      val: 'text-[#243447]',
    },
  };
  const t = tones[tone] || tones.blue;

  return (
    <div className={`rounded-2xl border p-5 shadow-soft transition hover:shadow-card ${t.card}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-[#64748B]">{title}</p>
          <p className={`mt-2 text-2xl font-bold tracking-tight ${t.val}`}>{value}</p>
          {subtitle && <p className="mt-1 text-xs text-[#94A3B8]">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${t.iconBg}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </div>
  );
}
