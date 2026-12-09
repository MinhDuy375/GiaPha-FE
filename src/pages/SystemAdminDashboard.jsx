import { useEffect, useState } from 'react';
import SystemAdminLayout from '../components/SystemAdminLayout';
import systemAdminService from '../services/systemAdminService';
import { Alert, Icon, PageHeader } from '../components/ui';

const metrics = [
  { key: 'familyTrees', label: 'Gia phả đang có', icon: 'tree' },
  { key: 'members', label: 'Thành viên', icon: 'users' },
  { key: 'users', label: 'Tài khoản người dùng', icon: 'user' },
];

export default function SystemAdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    systemAdminService.getDashboard()
      .then(setStats)
      .catch(exception => setError(exception.response?.data?.message || 'Không thể tải thống kê hệ thống.'));
  }, []);

  return (
    <SystemAdminLayout>
      <PageHeader title="Tổng quan hệ thống" />
      {error && <Alert variant="error" style={{ marginBottom: 16 }}>{error}</Alert>}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
        {metrics.map(metric => (
          <section className="card" key={metric.key} style={{ padding: 24, display: 'flex', alignItems: 'center', gap: 16 }}>
            <span className="ui-modal__icon" style={{ width: 48, height: 48 }} aria-hidden="true"><Icon name={metric.icon} size={24} /></span>
            <div>
              <div className="ui-muted" style={{ marginBottom: 6 }}>{metric.label}</div>
              {stats
                ? <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-primary)', lineHeight: 1 }}>{Number(stats[metric.key]).toLocaleString('vi-VN')}</div>
                : <span className="ui-skeleton" style={{ width: 90, height: 28 }} />}
            </div>
          </section>
        ))}
      </div>
    </SystemAdminLayout>
  );
}
