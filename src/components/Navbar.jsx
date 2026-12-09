import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import roleGroupService from '../services/roleGroupService';
import { assetUrl } from '../services/api';
import NotificationBell from './NotificationBell';
import { useMessaging } from '../contexts/messagingContextValue';
import MenuIcon from './MenuIcon';
import { useFeedback } from './ui';

const IconLogout = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <polyline points="16 17 21 12 16 7" />
    <line x1="21" y1="12" x2="9" y2="12" />
  </svg>
);

const IconUser = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
    <circle cx="12" cy="7" r="4" />
  </svg>
);

const IconSidebar = ({ filled }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="26" height="26">
    <rect x="3" y="4" width="18" height="16" rx="3" />
    {filled && <rect x="3" y="4" width="6" height="16" rx="3" fill="currentColor" />}
    <line x1="9" y1="4" x2="9" y2="20" />
  </svg>
);

const IconSearch = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
    <circle cx="11" cy="11" r="7" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
  </svg>
);

const IconHelp = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20">
    <circle cx="12" cy="12" r="10" />
    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
    <line x1="12" y1="17" x2="12.01" y2="17" />
  </svg>
);

const menuRoutes = {
  tree_view: '/family-tree',
  member_list: '/members',
  kinship: '/kinship',
  gallery: '/gallery',
  events: '/events',
  membership: '/membership',
  role_group: '/permissions',
  relationships: '/relationships',
  statistics: '/statistics',
  user_manage: '/users',
  import_export: '/import-export',
  family_tree_builder: '/family-tree-builder',
  family_info: '/family-information',
  deceased_profile: '/deceased-profiles',
  ancestral_hall: '/ancestral-halls',
  family_history: '/family-history',
  family_document: '/family-documents',
  finance_funds: '/finance/funds',
  finance_campaigns: '/finance/campaigns',
  finance_income: '/finance/income',
  finance_expense: '/finance/expense',
  finance_reports: '/finance/reports',
  messages: '/messages',
};

// Dữ liệu mẫu cho panel tìm kiếm (làm logic thật sau)
const SAMPLE_MEMBERS = [
  { id: 'm1', name: 'Nguyễn Văn An', sub: 'Đời 5 · Trưởng chi' },
  { id: 'm2', name: 'Nguyễn Thị Bình', sub: 'Đời 5 · Con gái' },
  { id: 'm3', name: 'Nguyễn Văn Cường', sub: 'Đời 6 · Con trai' },
  { id: 'm4', name: 'Trần Thị Dung', sub: 'Đời 4 · Dâu trưởng' },
];
const SAMPLE_EVENTS = [
  { id: 'e1', name: 'Giỗ tổ dòng họ', sub: '15/03 Âm lịch · Nhà thờ họ' },
  { id: 'e2', name: 'Họp mặt đầu xuân', sub: '02/02/2027 · Hội trường' },
  { id: 'e3', name: 'Lễ khánh thành nhà thờ', sub: '20/05/2027 · Nhà thờ họ' },
];

const normalize = (text) =>
  (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');


export default function Navbar({ children }) {
  const { user, logout: doLogout } = useAuth();
  const { confirm } = useFeedback();
  const logout = async () => {
    setMenuOpen(false);
    if (await confirm({ title: 'Đăng xuất?', message: 'Bạn sẽ cần đăng nhập lại để tiếp tục.', confirmText: 'Đăng xuất' })) doLogout();
  };
  const { permissions = [], currentTreeName, clearSelectedTree } = useFamilyTree();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const messaging = useMessaging();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(() => localStorage.getItem('sidebarPinned') === 'true');
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [navigation, setNavigation] = useState([]);
  const menuRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    roleGroupService.getNavigation().then(setNavigation).catch(() => setNavigation([]));
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 640) setMobileMenuOpen(false);
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toggleSidebar = () => {
    setSidebarPinned(value => {
      localStorage.setItem('sidebarPinned', String(!value));
      return !value;
    });
  };

  const openMobileDrawer = () => setMobileMenuOpen(true);
  const closeMobileDrawer = () => setMobileMenuOpen(false);

  const avatarSrc = assetUrl(user?.avatarUrl);
  const avatarInitial = (user?.fullName || user?.username)?.charAt(0).toUpperCase();

  const sidebarOpen = sidebarPinned || sidebarHovered || mobileMenuOpen;
  const visibleMenus = navigation.filter(menu =>
    (menu.alias === 'ancestral_hall' || menu.permissions?.some(permission => permissions.includes(permission))) &&
    menuRoutes[menu.alias],
  );
  const parentMenus = navigation
    .filter(menu => !menu.parentId)
    .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
  const groupedMenus = parentMenus.map(parent => ({
    parent,
    children: visibleMenus
      .filter(menu => menu.parentId === parent.id)
      .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0)),
  })).filter(group => group.children.length > 0);

  const goTo = (route) => {
    navigate(route);
    closeMobileDrawer();
  };

  const switchTree = () => {
    clearSelectedTree();
    closeMobileDrawer();
    navigate('/select-tree');
  };

  // Danh sách menu dùng cho ô tìm kiếm
  const searchEntries = [
    ...groupedMenus.flatMap(({ parent, children }) =>
      children.map(menu => ({ id: menu.id, name: menu.name, group: parent.name, icon: menu.icon, route: menuRoutes[menu.alias] })),
    ),
    { id: 'switch-tree', name: 'Đổi dòng họ', group: '', icon: 'switch', action: 'switch' },
  ];
  const normalizedQuery = normalize(searchQuery.trim());
  const searchResults = normalizedQuery
    ? searchEntries.filter(entry => normalize(entry.name).includes(normalizedQuery) || normalize(entry.group).includes(normalizedQuery)).slice(0, 8)
    : [];
  const matchText = (...fields) => normalize(fields.join(' ')).includes(normalizedQuery);
  const menuChips = normalizedQuery ? searchResults.slice(0, 6) : searchEntries.slice(0, 6);
  const memberResults = (normalizedQuery ? SAMPLE_MEMBERS.filter(m => matchText(m.name, m.sub)) : SAMPLE_MEMBERS).slice(0, 3);
  const eventResults = (normalizedQuery ? SAMPLE_EVENTS.filter(ev => matchText(ev.name, ev.sub)) : SAMPLE_EVENTS).slice(0, 3);
  const hasSearchResults = menuChips.length + memberResults.length + eventResults.length > 0;
  const closeSearchPanel = () => { setSearchQuery(''); setSearchOpen(false); };

  const selectSearchEntry = (entry) => {
    setSearchQuery('');
    setSearchOpen(false);
    if (entry.action === 'switch') switchTree();
    else goTo(entry.route);
  };

  const onSearchKeyDown = (e) => {
    if (e.key === 'Enter' && searchResults[0]) selectSearchEntry(searchResults[0]);
    if (e.key === 'Escape') { setSearchOpen(false); e.currentTarget.blur(); }
  };

  return (
    <>
      <div className={`mobile-backdrop ${mobileMenuOpen ? 'mobile-backdrop-visible' : ''}`} onClick={closeMobileDrawer} />
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-expanded' : 'sidebar-collapsed'} ${sidebarPinned ? 'sidebar-pinned' : ''} ${mobileMenuOpen ? 'sidebar-mobile-open' : ''}`} aria-label="Điều hướng gia phả" onMouseEnter={() => setSidebarHovered(true)} onMouseLeave={() => setSidebarHovered(false)}>
        <nav className="sidebar-nav">
          {groupedMenus.map(({ parent, children }) => (
            <div key={parent.id} className="sidebar-menu-group">
              <div className="sidebar-menu-group-title" title={parent.name}>
                <span>{parent.name}</span>
              </div>
              {children.map(menu => (
                <button
                  key={menu.id}
                  className={`sidebar-item sidebar-submenu-item ${pathname === menuRoutes[menu.alias] || (menu.alias === 'messages' && pathname.startsWith('/messages/')) ? 'sidebar-item-active' : ''}`}
                  title={sidebarOpen ? undefined : menu.name}
                  onClick={() => goTo(menuRoutes[menu.alias])}
                >
                  <MenuIcon name={menu.icon} /><span>{menu.name}</span>
                </button>
              ))}
            </div>
          ))}
          <div className="sidebar-menu-group sidebar-menu-group-last">
            <button className="sidebar-item sidebar-submenu-item" title={sidebarOpen ? undefined : 'Đổi dòng họ'} onClick={switchTree}>
              <MenuIcon name="switch" /><span>Đổi dòng họ</span>
            </button>
          </div>
        </nav>
      </aside>
      <nav className="navbar" aria-label="Main navigation">
        <div className="navbar-inner">
          <div className="navbar-left">
            <button
              className="sidebar-toggle"
              onClick={toggleSidebar}
              title={sidebarPinned ? 'Thu gọn menu' : 'Ghim menu mở rộng'}
              aria-label={sidebarPinned ? 'Thu gọn menu' : 'Ghim menu mở rộng'}
            >
              <IconSidebar filled={sidebarPinned} />
            </button>
            <button className="mobile-menu-button" aria-label={mobileMenuOpen ? 'Thu gọn menu' : 'Mở menu'} onClick={mobileMenuOpen ? closeMobileDrawer : openMobileDrawer}>
              <span className="mobile-menu-icon">
                {mobileMenuOpen ? <><span className="mobile-menu-icon-close" /><span className="mobile-menu-icon-close mobile-menu-icon-close-second" /></> : <><span /><span /><span /></>}
              </span>
            </button>
            <div className="navbar-brand" style={{ cursor: 'pointer' }} onClick={() => navigate('/')}>
              <img src="/chimlactrans.png" alt="Logo Lạc Việt" className="navbar-logo" style={{ width: '30px' }} />
              <span className="navbar-tree-name" title={currentTreeName || 'Lạc Việt'}>
                {currentTreeName || 'Lạc Việt'}
              </span>
            </div>
          </div>

          <div className="navbar-search" ref={searchRef}>
            <span className="navbar-search-icon"><IconSearch /></span>
            <input
              type="text"
              className="navbar-search-input"
              placeholder="Tìm kiếm menu..."
              value={searchQuery}
              onChange={e => { setSearchQuery(e.target.value); setSearchOpen(true); }}
              onFocus={() => setSearchOpen(true)}
              onKeyDown={onSearchKeyDown}
              aria-label="Tìm kiếm menu"
            />
            {searchOpen && (
              <div className="navbar-search-panel">
                {!hasSearchResults ? (
                  <div className="navbar-search-empty">Không tìm thấy kết quả phù hợp</div>
                ) : (
                  <>
                    {menuChips.length > 0 && (
                      <div className="search-section">
                        <div className="search-section-title">{normalizedQuery ? 'Menu' : 'Truy cập nhanh'}</div>
                        <div className="search-chips">
                          {menuChips.map(entry => (
                            <button key={entry.id} className="search-chip" onClick={() => selectSearchEntry(entry)}>
                              <MenuIcon name={entry.icon} />
                              <span>{entry.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    {memberResults.length > 0 && (
                      <div className="search-section">
                        <div className="search-section-title">Thành viên</div>
                        {memberResults.map(m => (
                          <button key={m.id} className="search-row" onClick={closeSearchPanel}>
                            <span className="search-row-avatar">{m.name.split(' ').pop().charAt(0)}</span>
                            <span className="search-row-text">
                              <span className="search-row-title">{m.name}</span>
                              <span className="search-row-sub">{m.sub}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {eventResults.length > 0 && (
                      <div className="search-section">
                        <div className="search-section-title">Sự kiện</div>
                        {eventResults.map(ev => (
                          <button key={ev.id} className="search-row" onClick={closeSearchPanel}>
                            <span className="search-row-avatar search-row-avatar-event"><MenuIcon name="calendar" /></span>
                            <span className="search-row-text">
                              <span className="search-row-title">{ev.name}</span>
                              <span className="search-row-sub">{ev.sub}</span>
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </>
                )}
                <div className="search-panel-footer">
                  <span>Enter để mở menu đầu tiên</span>
                  <span>Esc để đóng</span>
                </div>
              </div>
            )}
          </div>

          <div className="navbar-actions">
            {messaging?.enabled && (
              <button
                className={`navbar-icon-btn ${pathname.startsWith('/messages') ? 'navbar-icon-btn-active' : ''}`}
                title="Nhắn tin"
                aria-label={messaging.totalUnread ? `Nhắn tin, ${messaging.totalUnread} tin chưa đọc` : 'Nhắn tin'}
                onClick={() => navigate('/messages')}
              >
                <MenuIcon name="chat" className="" size={20} />
                {messaging.totalUnread > 0 && <span className="navbar-icon-badge">{messaging.totalUnread > 99 ? '99+' : messaging.totalUnread}</span>}
              </button>
            )}
            <NotificationBell />
            <button className="navbar-icon-btn" title="Hướng dẫn sử dụng" aria-label="Hướng dẫn sử dụng" onClick={() => navigate('/guide')}>
              <IconHelp />
            </button>

            <div style={{ position: 'relative' }} ref={menuRef}>
              <div
                className="navbar-user"
                style={{ cursor: 'pointer', padding: '4px 12px', borderRadius: 8, transition: 'background 0.2s', background: menuOpen ? 'var(--color-surface-2)' : 'transparent', display: 'flex', alignItems: 'center', gap: 10 }}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                <div className="navbar-avatar" aria-label={"User " + (user?.fullName || user?.username)}>
                  {avatarSrc ? <img src={avatarSrc} alt="" className="navbar-avatar-img" /> : avatarInitial}
                </div>
                <div style={{ flexDirection: 'column', display: window.innerWidth <= 1024 ? 'none' : 'flex' }}>
                  <span style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-text-primary)', lineHeight: 1.2 }}>
                    {user?.fullName || user?.username}
                  </span>
                </div>
              </div>

              {menuOpen && (
                <div style={{
                  position: 'absolute', top: '100%', right: 0, marginTop: 8,
                  background: 'var(--color-surface)', border: '1px solid var(--color-border)',
                  borderRadius: 'var(--radius-lg)', boxShadow: 'var(--shadow-lg)',
                  width: 220, zIndex: 100, overflow: 'hidden'
                }}>
                  <div style={{ padding: '16px', borderBottom: '1px solid var(--color-border)', background: 'var(--color-surface-2)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                    <div className="navbar-avatar" style={{ width: 48, height: 48, fontSize: '1.2rem', marginBottom: 12 }} aria-label={"User " + (user?.fullName || user?.username)}>
                      {avatarSrc ? <img src={avatarSrc} alt="" className="navbar-avatar-img" /> : avatarInitial}
                    </div>
                    <div style={{ fontWeight: 700, color: 'var(--color-text-primary)', fontSize: '0.95rem' }}>
                      {user?.fullName || user?.username}
                    </div>
                    {user?.email && <div style={{ fontSize: '0.8rem', color: 'var(--color-text-muted)', marginTop: 2 }}>{user.email}</div>}
                  </div>
                  <div style={{ padding: 4 }}>
                    <button
                      onClick={() => { setMenuOpen(false); navigate('/profile'); }}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', background: 'none', border: 'none',
                        color: 'var(--color-text-primary)', cursor: 'pointer',
                        borderRadius: 6, fontSize: '0.9rem', textAlign: 'left'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--color-surface-2)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <IconUser /> Hồ sơ cá nhân
                    </button>
                    <button
                      onClick={logout}
                      style={{
                        width: '100%', display: 'flex', alignItems: 'center', gap: 10,
                        padding: '10px 12px', background: 'none', border: 'none',
                        color: 'var(--color-error)', cursor: 'pointer',
                        borderRadius: 6, fontSize: '0.9rem', textAlign: 'left'
                      }}
                      onMouseEnter={e => e.currentTarget.style.background = 'var(--color-error-bg)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'none'}
                    >
                      <IconLogout /> Đăng xuất
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </nav>
      {children && <div className="page-actions"><div className="page-actions-inner">{children}</div></div>}
    </>
  );
}