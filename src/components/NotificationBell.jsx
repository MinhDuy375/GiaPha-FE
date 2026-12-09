import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import memberService from '../services/memberService';
import eventService from '../services/eventService';
import membershipService from '../services/membershipService';
import { formatLunarDate } from '../utils/lunarCalendar';
import { dateKey, dayBadge, getUpcomingBirthdays, getUpcomingEvents, getUpcomingMemorials, startOfDay } from '../utils/upcoming';

// Số ngày tới được coi là "sắp diễn ra" để báo trên chuông
const NOTIFY_WITHIN_DAYS = 7;
const CACHE_TTL_MS = 5 * 60 * 1000;
const MAX_READ_IDS = 300;

// Navbar được render lại ở mỗi trang -> cache dữ liệu theo dòng họ để không gọi API liên tục
let sourceCache = { key: null, at: 0, data: null };

async function loadSources(treeId, { canViewEvents, canManageMembership }) {
  const key = `${treeId}:${canViewEvents}:${canManageMembership}`;
  if (sourceCache.key === key && Date.now() - sourceCache.at < CACHE_TTL_MS) return sourceCache.data;
  const [summary, events, joinRequests] = await Promise.all([
    memberService.getDashboardSummary().catch(() => null),
    canViewEvents ? eventService.getEvents().catch(() => []) : Promise.resolve([]),
    canManageMembership ? membershipService.getJoinRequests().catch(() => []) : Promise.resolve([]),
  ]);
  const data = { summary, events, joinRequests };
  sourceCache = { key, at: Date.now(), data };
  return data;
}

const loadReadIds = (key) => {
  try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); }
  catch { return new Set(); }
};

const relativeTime = (value) => {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(value).getTime()) / 60000));
  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin} phút trước`;
  const diffHour = Math.round(diffMin / 60);
  if (diffHour < 24) return `${diffHour} giờ trước`;
  const diffDay = Math.round(diffHour / 24);
  return diffDay === 1 ? 'Hôm qua' : `${diffDay} ngày trước`;
};

const shortDate = (date) => date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

const ICONS = {
  calendar: 'M4 5h16v15H4zM8 3v4M16 3v4M4 10h16',
  flame: 'M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  userPlus: 'M15 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M16 11h6',
  user: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8',
  bellOff: 'M18 8a6 6 0 0 0-9.33-5M6.26 6.26A5.86 5.86 0 0 0 6 8c0 7-3 9-3 9h14M13.73 21a2 2 0 0 1-3.46 0M3 3l18 18',
};
const NotifIcon = ({ name }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

const IconBell = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
    <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

// Ghép dữ liệu thành các thẻ thông báo. id gắn với ngày diễn ra để năm sau báo lại.
function buildNotifications({ summary, events, joinRequests }, { user, permissions }) {
  const today = startOfDay();
  const opts = { today, withinDays: NOTIFY_WITHIN_DAYS };
  const items = [];

  if (joinRequests?.length) {
    const latest = joinRequests[0];
    const names = joinRequests.slice(0, 2).map(r => r.userName).filter(Boolean).join(', ');
    items.push({
      id: `join:${joinRequests.length}:${latest.id}`,
      kind: 'join', tone: 'blue', icon: 'userPlus', priority: 0,
      title: `${joinRequests.length} yêu cầu tham gia dòng họ đang chờ duyệt`,
      sub: names + (joinRequests.length > 2 ? ` và ${joinRequests.length - 2} người khác` : ''),
      badge: relativeTime(latest.createdAt),
      route: '/membership',
    });
  }

  getUpcomingEvents(events, opts).forEach(e => items.push({
    id: `event:${e.id}:${dateKey(e.date)}`,
    kind: 'event', tone: 'red', icon: 'calendar', priority: 1, diff: e.diff,
    title: e.diff === 0 ? `Hôm nay: ${e.title}` : `Sự kiện sắp tới: ${e.title}`,
    sub: `${shortDate(e.date)} · Âm lịch ${formatLunarDate(e.date, false)}${e.memberName ? ` · ${e.memberName}` : ''}`,
    badge: dayBadge(e.diff), hot: e.diff <= 1,
    route: '/events',
  }));

  getUpcomingMemorials(summary?.memorials, opts).forEach(m => items.push({
    id: `memorial:${m.id}:${dateKey(m.date)}`,
    kind: 'memorial', tone: 'teal', icon: 'flame', priority: 1, diff: m.diff,
    title: `Ngày giỗ ${m.fullName}`,
    sub: `${m.anniversary ? `Giỗ lần thứ ${m.anniversary} · ` : ''}${m.dateLabel} · ${shortDate(m.date)}`,
    badge: dayBadge(m.diff), hot: m.diff <= 1,
    route: permissions.includes('deceased_profile.view') ? '/deceased-profiles' : null,
  }));

  getUpcomingBirthdays(summary?.birthdays, opts).forEach(b => items.push({
    id: `birthday:${b.id}:${dateKey(b.date)}`,
    kind: 'birthday', tone: 'amber', icon: 'gift', priority: 2, diff: b.diff,
    title: `Sinh nhật ${b.fullName}`,
    sub: `${b.age ? `Tròn ${b.age} tuổi · ` : ''}${shortDate(b.date)}`,
    badge: dayBadge(b.diff), hot: b.diff === 0,
    route: null,
  }));

  if (user && !user.avatarUrl) {
    items.push({
      id: 'account:avatar',
      kind: 'account', tone: 'gray', icon: 'user', priority: 3,
      title: 'Thêm ảnh đại diện cho tài khoản',
      sub: 'Giúp người thân trong dòng họ dễ nhận ra bạn.',
      badge: 'Hồ sơ',
      route: '/profile',
    });
  }

  // Ưu tiên việc cần xử lý, rồi tới mốc gần nhất
  return items.sort((a, b) => (a.diff ?? -1) - (b.diff ?? -1) || a.priority - b.priority);
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { permissions = [] } = useFamilyTree();
  const navigate = useNavigate();
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [sources, setSources] = useState(null);
  const treeId = localStorage.getItem('currentFamilyTreeId');
  const readKey = `notifRead:${user?.id || user?.email || 'anon'}:${treeId || 'none'}`;
  // Danh sách đã đọc lưu theo user + dòng họ; đổi dòng họ thì đọc lại từ storage
  const [readState, setReadState] = useState(() => ({ key: readKey, ids: loadReadIds(readKey) }));
  const readIds = readState.key === readKey ? readState.ids : loadReadIds(readKey);

  const canViewEvents = permissions.includes('event.view');
  const canManageMembership = permissions.includes('membership.manage');

  useEffect(() => {
    if (!treeId) return undefined;
    let cancelled = false;
    loadSources(treeId, { canViewEvents, canManageMembership }).then(data => { if (!cancelled) setSources(data); });
    return () => { cancelled = true; };
  }, [treeId, canViewEvents, canManageMembership]);

  useEffect(() => {
    if (!open) return undefined;
    const onClick = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onClick);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onClick); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const notifications = buildNotifications((treeId && sources) || {}, { user, permissions });
  const unreadCount = notifications.filter(n => !readIds.has(n.id)).length;

  const persistRead = (ids) => {
    const next = new Set([...readIds, ...ids]);
    localStorage.setItem(readKey, JSON.stringify([...next].slice(-MAX_READ_IDS)));
    setReadState({ key: readKey, ids: next });
  };

  const markAllRead = () => persistRead(notifications.map(n => n.id));

  const openItem = (n) => {
    persistRead([n.id]);
    if (n.route) { setOpen(false); navigate(n.route); }
  };

  return (
    <div className="notif-wrap" ref={ref}>
      <button
        className="navbar-icon-btn"
        title="Thông báo"
        aria-label={unreadCount ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => setOpen(o => !o)}
      >
        <IconBell />
        {unreadCount > 0 && <span className="navbar-icon-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {open && (
        <div className="notif-dropdown" role="dialog" aria-label="Thông báo">
          <div className="notif-dropdown-header">
            <span>Thông báo{unreadCount > 0 ? ` (${unreadCount} mới)` : ''}</span>
            {unreadCount > 0 && <button className="notif-mark-read" onClick={markAllRead}>Đánh dấu đã đọc</button>}
          </div>
          <div className="notif-dropdown-list">
            {notifications.length === 0 ? (
              <div className="notif-empty">
                <span className="notif-card-icon notif-tone-gray"><NotifIcon name="bellOff" /></span>
                <div>Không có thông báo mới</div>
                <small>Sự kiện, ngày giỗ và sinh nhật trong {NOTIFY_WITHIN_DAYS} ngày tới sẽ hiện ở đây.</small>
              </div>
            ) : notifications.map(n => {
              const unread = !readIds.has(n.id);
              return (
                <button
                  key={n.id}
                  type="button"
                  className={`notif-card ${unread ? 'notif-card-unread' : ''} ${n.route ? '' : 'notif-card-static'}`}
                  onClick={() => openItem(n)}
                >
                  <span className={`notif-card-icon notif-tone-${n.tone}`}><NotifIcon name={n.icon} /></span>
                  <span className="notif-card-body">
                    <span className="notif-card-title">{n.title}</span>
                    {n.sub && <span className="notif-card-sub">{n.sub}</span>}
                  </span>
                  <span className={`notif-card-badge ${n.hot ? 'is-hot' : ''}`}>{n.badge}</span>
                  {unread && <span className="notif-card-dot" aria-label="Chưa đọc" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
