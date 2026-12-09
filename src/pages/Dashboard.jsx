import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";
import { useFamilyTree } from "../contexts/FamilyTreeContext";
import Navbar from "../components/Navbar";
import eventService from "../services/eventService";
import memberService from "../services/memberService";
import { assetUrl } from "../services/api";
import { formatLunarDate, solarToLunar } from "../utils/lunarCalendar";
import { dayBadge, getUpcomingBirthdays, getUpcomingEvents, getUpcomingMemorials, startOfDay } from "../utils/upcoming";
import "./Dashboard.css";

/* =====================================================================
   ICON
   ===================================================================== */
const ICONS = {
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75',
  tree: 'M12 22V12M12 12 5 7M12 12l7-5M5 7V4M19 7V4',
  layers: 'M12 2 2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  grave: 'M12 3v18M6 8h12M7 21h10M8 8V5h8v3',
  userPlus: 'M15 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M16 11h6',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3.5 2',
  calendar: 'M4 5h16v15H4zM8 3v4M16 3v4M4 10h16',
  image: 'M4 5h16v14H4zM8 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4M4 16l4-4 3 3 2-2 7 6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  plus: 'M12 5v14M5 12h14',
  gift: 'M20 12v9H4v-9M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7zM12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z',
  flame: 'M12 2c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  check: 'M5 12l5 5 9-10',
  x: 'M6 6l12 12M18 6 6 18',
  trend: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  link: 'M10 13a5 5 0 0 0 7.07.07l2-2a5 5 0 0 0-7.07-7.07L11 5M14 11a5 5 0 0 0-7.07-.07l-2 2A5 5 0 0 0 12 20l1-1',
  shield: 'M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z',
  chevL: 'M15 6l-6 6 6 6',
  chevR: 'M9 6l6 6-6 6',
};

function Icon({ name, size }) {
  return (
    <svg className="db-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={size ? { width: size, height: size } : undefined} aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

/* =====================================================================
   COMPONENT NHỎ
   ===================================================================== */
// Đồng hồ chạy riêng: mỗi giây chỉ render lại phần giờ
function LiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <>{now.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })}</>;
}

function Composition({ summary, loading }) {
  const male = summary?.male || 0;
  const female = summary?.female || 0;
  const total = summary?.total || 0;
  const other = Math.max(0, total - male - female);
  const malePct = total ? (male / total) * 100 : 0;
  const femalePct = total ? (female / total) * 100 : 0;
  const generations = summary?.generations || [];
  const maxGen = Math.max(1, ...generations.map(g => g.count));
  return (
    <section className="db-card db-c4">
      <div className="db-card-head">
        <h3 className="db-card-title">Cơ cấu thành viên</h3>
      </div>
      {loading ? <div className="db-empty">Đang tải số liệu...</div> : total === 0 ? (
        <div className="db-empty">Dòng họ chưa có thành viên nào.</div>
      ) : (
        <>
          <div className="db-donut-row">
            <div className="db-donut">
              <svg viewBox="0 0 36 36" role="img" aria-label={`Nam ${male}, nữ ${female}` + (other ? `, chưa rõ ${other}` : '')}>
                <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-border)" strokeWidth="4" />
                <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-accent)" strokeWidth="4" strokeDasharray={`${femalePct} ${100 - femalePct}`} strokeDashoffset={-malePct} transform="rotate(-90 18 18)" />
                <circle cx="18" cy="18" r="15.9155" fill="none" stroke="var(--color-primary)" strokeWidth="4" strokeDasharray={`${malePct} ${100 - malePct}`} transform="rotate(-90 18 18)" />
              </svg>
              <div className="db-donut-center"><strong>{total.toLocaleString('vi-VN')}</strong><span>thành viên</span></div>
            </div>
            <ul className="db-legend">
              <li><i style={{ background: 'var(--color-primary)' }} />Nam <b>{male.toLocaleString('vi-VN')}</b></li>
              <li><i style={{ background: 'var(--color-accent)' }} />Nữ <b>{female.toLocaleString('vi-VN')}</b></li>
              {other > 0 && <li><i style={{ background: 'var(--color-border)' }} />Chưa rõ <b>{other.toLocaleString('vi-VN')}</b></li>}
            </ul>
          </div>
          {generations.length > 0 && (
            <>
              <div className="db-gen-title">Phân bố theo thế hệ</div>
              <div className="db-gen-bars">
                {generations.map(g => (
                  <div key={g.level} className="db-gen-col" title={`Đời ${g.level}: ${g.count} người`}>
                    <span className="db-gen-num">{g.count}</span>
                    <div className="db-gen-bar" style={{ height: `${Math.max(6, (g.count / maxGen) * 100)}%` }} />
                    <span className="db-gen-label">{g.level}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}

function PersonAvatar({ person, tone, icon }) {
  const src = assetUrl(person.avatarUrl);
  if (src) return <img className="db-avatar db-avatar-img" src={src} alt="" />;
  return <span className={`db-round ${tone}`}><Icon name={icon} size={16} /></span>;
}

function MiniCalendar({ eventDates, today }) {
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const lead = (new Date(year, month, 1).getDay() + 6) % 7; // tuần bắt đầu từ thứ Hai
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const eventKeys = new Set(eventDates.map(d => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`));
  const cells = [...Array(lead).fill(null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];
  const shift = (delta) => setCursor(new Date(year, month + delta, 1));
  return (
    <section className="db-card db-c4">
      <div className="db-card-head">
        <h3 className="db-card-title">Lịch dòng họ</h3>
        <div className="db-cal-nav">
          <button onClick={() => shift(-1)} aria-label="Tháng trước"><Icon name="chevL" size={16} /></button>
          <span>Tháng {month + 1}/{year}</span>
          <button onClick={() => shift(1)} aria-label="Tháng sau"><Icon name="chevR" size={16} /></button>
        </div>
      </div>
      <div className="db-cal-grid db-cal-week">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map(d => <span key={d}>{d}</span>)}
      </div>
      <div className="db-cal-grid">
        {cells.map((day, i) => {
          if (!day) return <span key={`e${i}`} />;
          const date = new Date(year, month, day);
          const lunar = solarToLunar(date);
          const isToday = date.toDateString() === today.toDateString();
          const hasEvent = eventKeys.has(`${year}-${month}-${day}`);
          return (
            <div key={day} className={'db-cal-day' + (isToday ? ' is-today' : '') + (hasEvent ? ' has-event' : '') + (i % 7 === 6 ? ' is-sun' : '')}>
              <b>{day}</b>
              <small>{lunar ? (lunar.day === 1 ? `${lunar.day}/${lunar.month}` : lunar.day) : ''}</small>
              {hasEvent && <i />}
            </div>
          );
        })}
      </div>
    </section>
  );
}

/* =====================================================================
   TRANG DASHBOARD
   ===================================================================== */
export default function Dashboard() {
  const { permissions, selectTree, currentTreeName } = useFamilyTree();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [summary, setSummary] = useState(null);
  const [summaryLoading, setSummaryLoading] = useState(true);
  const [summaryError, setSummaryError] = useState('');
  const [rawEvents, setRawEvents] = useState([]);

  const has = (perm) => permissions?.includes(perm);
  const canViewEvents = has('event.view');

  useEffect(() => {
    const treeId = localStorage.getItem('currentFamilyTreeId');
    const treeName = localStorage.getItem('currentFamilyTreeName');
    if (treeId) selectTree(treeId, treeName).catch(() => { });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;
    memberService.getDashboardSummary()
      .then(data => { if (!cancelled) { setSummary(data); setSummaryError(''); } })
      .catch(() => { if (!cancelled) setSummaryError('Không tải được số liệu dòng họ. Vui lòng thử tải lại trang.'); })
      .finally(() => { if (!cancelled) setSummaryLoading(false); });
    return () => { cancelled = true; };
  }, [currentTreeName]);

  useEffect(() => {
    if (!canViewEvents) return;
    eventService.getEvents().then(setRawEvents).catch(() => setRawEvents([]));
  }, [canViewEvents]);

  const today = new Date();
  const startOfToday = startOfDay(today);
  const shortDate = (date) => date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });

  // Bảng tra âm lịch được cache trong utils/upcoming nên tính lại mỗi lần render vẫn nhẹ
  const eventList = getUpcomingEvents(canViewEvents ? rawEvents : [], { today: startOfToday });
  const birthdays = getUpcomingBirthdays(summary?.birthdays, { today: startOfToday });
  const memorials = getUpcomingMemorials(summary?.memorials, { today: startOfToday });

  const todayCount = eventList.filter(e => e.diff === 0).length + memorials.filter(m => m.diff === 0).length;

  const hour = today.getHours();
  const greeting = hour < 11 ? 'Chào buổi sáng' : hour < 14 ? 'Chào buổi trưa' : hour < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
  const displayName = user?.fullName || user?.username || '';

  // Trang chủ ai cũng xem được nên chỉ hiện thao tác người dùng có quyền làm
  const quickActions = [
    { label: 'Xem cây gia phả', icon: 'tree', to: '/family-tree', perm: 'tree_view.view' },
    { label: 'Thêm thành viên', icon: 'userPlus', to: '/members', perm: 'member_list.create' },
    { label: 'Tạo sự kiện', icon: 'calendar', to: '/events', perm: 'event.manage' },
    { label: 'Tải ảnh lên', icon: 'upload', to: '/gallery', perm: 'gallery.manage' },
    { label: 'Xuất phả hệ', icon: 'download', to: '/import-export', perm: 'import_export.view' },
  ].filter(a => has(a.perm));

  const fmt = (n) => (summaryLoading ? '…' : (n ?? 0).toLocaleString('vi-VN'));
  const kpis = [
    { key: 'members', label: 'Tổng thành viên', value: fmt(summary?.total), icon: 'users', tone: 'red' },
    { key: 'generations', label: 'Số thế hệ', value: fmt(summary?.generationCount), icon: 'layers', tone: 'amber' },
    { key: 'alive', label: 'Còn sống', value: fmt(summary?.alive), icon: 'users', tone: 'green' },
    { key: 'deceased', label: 'Đã khuất', value: fmt(summary?.deceased), icon: 'grave', tone: 'teal' },
  ];

  // Chấm trên lịch: sự kiện và ngày giỗ trong khoảng 2 tháng tới
  const calendarDates = [...eventList, ...memorials].filter(e => e.diff <= 62).map(e => e.date);

  return (
    <div className="page">
      <Navbar />
      <main className="db-page">

        {/* ===== HERO ===== */}
        <section className="db-hero">
          <Icon name="tree" size={160} />
          <div className="db-hero-left">
            <div className="db-hero-eyebrow">{currentTreeName ? `Dòng họ ${currentTreeName}` : 'Gia phả dòng họ'}</div>
            <h1 className="db-hero-title">{greeting}{displayName ? `, ${displayName}` : ''}</h1>
            <p className="db-hero-sub">
              {todayCount > 0
                ? `Hôm nay có ${todayCount} sự kiện / ngày giỗ cần chú ý. Chúc dòng họ một ngày nhiều niềm vui.`
                : 'Hôm nay chưa có sự kiện nào. Chúc dòng họ một ngày bình an.'}
            </p>
            {quickActions.length > 0 && (
              <div className="db-hero-actions">
                {quickActions.map(a => (
                  <button key={a.label} className="db-hero-btn" onClick={() => navigate(a.to)}>
                    <Icon name={a.icon} size={15} />{a.label}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div className="db-hero-right">
            <div className="db-hero-time"><Icon name="clock" size={20} /><LiveClock /></div>
            <div className="db-hero-date">{today.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })}</div>
            <div className="db-hero-lunar">Âm lịch: {formatLunarDate(today)}</div>
          </div>
        </section>

        {summaryError && <div className="db-error" role="alert">{summaryError}</div>}

        {/* ===== KPI ===== */}
        <section className="db-kpis">
          {kpis.map(k => (
            <article key={k.key} className={`db-kpi db-tone-${k.tone}`}>
              <span className="db-kpi-icon"><Icon name={k.icon} size={18} /></span>
              <div>
                <div className="db-kpi-value">{k.value}</div>
                <div className="db-kpi-label">{k.label}</div>
              </div>
            </article>
          ))}
        </section>

        {/* ===== CƠ CẤU / LỊCH / SỰ KIỆN ===== */}
        <div className="db-grid">
          <Composition summary={summary} loading={summaryLoading} />
          <MiniCalendar eventDates={calendarDates} today={today} />

          <section className="db-card db-c4">
            <div className="db-card-head">
              <h3 className="db-card-title">Sự kiện sắp tới</h3>
              {canViewEvents && <button className="db-link" onClick={() => navigate('/events')}>Xem tất cả →</button>}
            </div>
            <div className="db-list">
              {!canViewEvents && <div className="db-empty">Bạn chưa được cấp quyền xem sự kiện dòng họ.</div>}
              {canViewEvents && eventList.length === 0 && <div className="db-empty">Chưa có sự kiện nào sắp diễn ra.</div>}
              {eventList.slice(0, 4).map(e => (
                <div key={e.id} className="db-item">
                  <div className="db-date-box"><b>{e.date.getDate()}</b><span>Th{e.date.getMonth() + 1}</span></div>
                  <div className="db-item-body">
                    <div className="db-item-title">{e.title}</div>
                    <div className="db-item-sub">Âm lịch {formatLunarDate(e.date, false)}{e.memberName ? ` · ${e.memberName}` : ''}</div>
                  </div>
                  <span className={'db-pill' + (e.diff <= 0 ? ' is-hot' : '')}>{dayBadge(e.diff)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* ===== SINH NHẬT / NGÀY GIỖ ===== */}
        <div className="db-grid">
          <section className="db-card db-c6">
            <div className="db-card-head">
              <h3 className="db-card-title">Sinh nhật sắp tới</h3>
            </div>
            <div className="db-list">
              {summaryLoading && <div className="db-empty">Đang tải...</div>}
              {!summaryLoading && birthdays.length === 0 && <div className="db-empty">Chưa có thành viên nào được ghi ngày sinh.</div>}
              {birthdays.slice(0, 4).map(p => (
                <div key={p.id} className="db-item">
                  <PersonAvatar person={p} tone="tone-amber" icon="gift" />
                  <div className="db-item-body">
                    <div className="db-item-title">{p.fullName}</div>
                    <div className="db-item-sub">{p.age ? `Tròn ${p.age} tuổi` : 'Sinh nhật'}</div>
                  </div>
                  <div className="db-item-side"><b>{shortDate(p.date)}</b><span>{dayBadge(p.diff)}</span></div>
                </div>
              ))}
            </div>
          </section>

          <section className="db-card db-c6">
            <div className="db-card-head">
              <h3 className="db-card-title">Ngày giỗ sắp tới</h3>
            </div>
            <div className="db-list">
              {summaryLoading && <div className="db-empty">Đang tải...</div>}
              {!summaryLoading && memorials.length === 0 && <div className="db-empty">Chưa có thông tin ngày giỗ.</div>}
              {memorials.slice(0, 4).map(p => (
                <div key={p.id} className="db-item">
                  <PersonAvatar person={p} tone="tone-teal" icon="flame" />
                  <div className="db-item-body">
                    <div className="db-item-title">{p.fullName}</div>
                    <div className="db-item-sub">{p.anniversary ? `Giỗ lần thứ ${p.anniversary} · ` : ''}{p.dateLabel}</div>
                  </div>
                  <div className="db-item-side"><b>{shortDate(p.date)}</b><span>{dayBadge(p.diff)}</span></div>
                </div>
              ))}
            </div>
          </section>
        </div>

      </main>
    </div>
  );
}
