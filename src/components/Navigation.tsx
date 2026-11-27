import type { ReactNode } from 'react';
import type { Tab } from '../types';

const TABS: { id: Tab; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'expenses', label: 'Expenses' },
  { id: 'investments', label: 'Investments' },
  { id: 'subscriptions', label: 'Subscriptions' },
];

interface Props {
  active: Tab;
  onChange: (tab: Tab) => void;
  children?: ReactNode;
}

export default function Navigation({ active, onChange, children }: Props) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="brand-mark" aria-hidden="true">₱</span>
        Money Tracker
      </div>
      <nav aria-label="Main">
        <ul>
          {TABS.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className={`nav-item${active === t.id ? ' active' : ''}`}
                aria-current={active === t.id ? 'page' : undefined}
                onClick={() => onChange(t.id)}
              >
                {t.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <div className="sidebar-footer">{children}</div>
    </aside>
  );
}
