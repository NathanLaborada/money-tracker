import { useCallback, useEffect, useState } from 'react';
import DataBackup from './components/DataBackup';
import Navigation from './components/Navigation';
import Toast, { type Notice } from './components/Toast';
import Dashboard from './pages/Dashboard';
import Expenses from './pages/Expenses';
import Investments from './pages/Investments';
import Subscriptions from './pages/Subscriptions';
import type { Actions, AppData, Collection, NoticeKind, Tab } from './types';
import { loadData, saveData } from './utils/storage';
import { useToday } from './useToday';

export default function App() {
  const [boot] = useState(loadData);
  const [data, setData] = useState<AppData>(boot.data);
  const [tab, setTab] = useState<Tab>('dashboard');
  const [notice, setNotice] = useState<Notice | null>(boot.warning ? { id: 0, kind: 'error', text: boot.warning } : null);
  const today = useToday();

  const notify = useCallback((kind: NoticeKind, text: string) => setNotice({ id: Date.now(), kind, text }), []);
  const dismiss = useCallback(() => setNotice(null), []);

  // Auto-save after every change.
  useEffect(() => {
    if (!saveData(data)) notify('error', 'Could not save to browser storage. Your latest change may be lost when you close the app.');
  }, [data, notify]);

  const actions: Actions = {
    upsert: (key, record) =>
      setData((d) => {
        const list = d[key] as { id: string }[];
        const next = list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? record : r)) : [...list, record];
        return { ...d, [key]: next };
      }),
    remove: (key: Collection, id: string) =>
      setData((d) => ({ ...d, [key]: (d[key] as { id: string }[]).filter((r) => r.id !== id) })),
    notify,
  };

  const page = { data, today, actions };

  return (
    <div className="layout">
      <Navigation active={tab} onChange={setTab}>
        <DataBackup data={data} onReplace={setData} notify={notify} />
      </Navigation>
      <main className="main">
        {tab === 'dashboard' && <Dashboard {...page} />}
        {tab === 'expenses' && <Expenses {...page} />}
        {tab === 'investments' && <Investments {...page} />}
        {tab === 'subscriptions' && <Subscriptions {...page} />}
      </main>
      <Toast notice={notice} onDismiss={dismiss} />
    </div>
  );
}
