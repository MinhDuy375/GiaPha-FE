import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button, Icon, Tabs, useFeedback } from './ui';

const links = [
  { to: '/system-admin', label: 'Tổng quan', icon: 'home' },
  { to: '/system-admin/accounts', label: 'Tài khoản QTV', icon: 'user-shield' },
  { to: '/system-admin/families', label: 'Quản lý gia phả', icon: 'tree' },
  { to: '/system-admin/menus', label: 'Quản lý menu', icon: 'menu' },
  { to: '/system-admin/master-data', label: 'Master Data', icon: 'database' },
];

export default function SystemAdminLayout({ children }) {
  const { user, logout } = useAuth();
  const { confirm } = useFeedback();
  const navigate = useNavigate();
  const location = useLocation();
  const current = links.find(link => link.to === location.pathname)?.to || links[0].to;

  const handleLogout = async () => {
    if (await confirm({ title: 'Đăng xuất?', message: 'Bạn sẽ rời khu vực quản trị hệ thống.', confirmText: 'Đăng xuất' })) {
      logout();
      navigate('/login');
    }
  };

  return (
    <div className="page">
      <header style={{ borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface)' }}>
        <div style={{ maxWidth: 1400, margin: '0 auto', padding: '14px 24px 0', display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span className="ui-modal__icon" aria-hidden="true"><Icon name="shield" /></span>
              <div>
                <div style={{ fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: '1.1rem', color: 'var(--color-text-primary)' }}>Quản trị hệ thống</div>
                <div className="ui-muted" style={{ fontSize: '.85rem' }}>{user?.fullName || user?.email}</div>
              </div>
            </div>
            <Button variant="outline" color="neutral" icon={<Icon name="external" />} onClick={handleLogout}>Đăng xuất</Button>
          </div>
          <Tabs
            value={current}
            onChange={navigate}
            aria-label="Điều hướng quản trị hệ thống"
            items={links.map(link => ({ value: link.to, label: link.label, icon: <Icon name={link.icon} /> }))}
          />
        </div>
      </header>
      <main className="page-content" style={{ maxWidth: 1400, margin: '0 auto' }}>
        {children}
      </main>
    </div>
  );
}
