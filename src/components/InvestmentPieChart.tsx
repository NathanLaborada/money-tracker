import { Cell, Legend, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type { InvestmentSlice } from '../utils/calculations';
import { formatPercent, formatPeso } from '../utils/currency';
import { EmptyState } from './Field';

// WunderUI chart palette, brand indigo first
const COLORS = ['#555cf3', '#1ad598', '#0ea5e9', '#f59e0b', '#e11d48', '#7c3aed', '#0f766e', '#ea580c', '#999df8', '#984070'];

export default function InvestmentPieChart({ slices }: { slices: InvestmentSlice[] }) {
  if (!slices.length) {
    return <EmptyState title="Nothing to chart yet">Your investment distribution will appear here after you add an investment.</EmptyState>;
  }
  const byName = new Map(slices.map((s) => [s.name, s]));
  const describe = (name: string) => {
    const s = byName.get(name);
    return s ? `${formatPeso(s.amount)} · ${formatPercent(s.share)}` : '';
  };

  return (
    <div className="chart" role="img" aria-label={`Investment distribution: ${slices.map((s) => `${s.name} ${describe(s.name)}`).join('; ')}`}>
      <ResponsiveContainer width="100%" height={340}>
        <PieChart>
          <Pie
            data={slices}
            dataKey="amount"
            nameKey="name"
            innerRadius="45%"
            outerRadius="80%"
            paddingAngle={slices.length > 1 ? 1 : 0}
            isAnimationActive={false}
            stroke="#fff"
          >
            {slices.map((s, i) => (
              <Cell key={s.name} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip formatter={(_value, name) => [describe(String(name)), String(name)]} />
          <Legend
            verticalAlign="bottom"
            iconType="circle"
            formatter={(value) => (
              <span className="legend-item">
                {String(value)} — {describe(String(value))}
              </span>
            )}
          />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
