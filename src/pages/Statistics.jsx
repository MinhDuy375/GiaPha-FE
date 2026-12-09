import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import memberService from '../services/memberService';
import { API_ORIGIN } from '../services/api';
import { formatLunarDate, solarToLunar } from '../utils/lunarCalendar';
import { toMemberOptions } from '../utils/memberOptions';
import { normalizeText } from '../components/ui/internal/utils';
import { Alert, Badge, Button, DataTable, Icon, ModalShell, Select, Spinner, Tabs, TextField } from '../components/ui';
import '../styles/statistics.css';


const AGE_BUCKETS = [
    { label: '0-5', min: 0, max: 5 },
    { label: '6-17', min: 6, max: 17 },
    { label: '18-39', min: 18, max: 39 },
    { label: '40-59', min: 40, max: 59 },
    { label: '60-69', min: 60, max: 69 },
    { label: '70-79', min: 70, max: 79 },
    { label: '80-89', min: 80, max: 89 },
    { label: 'Trên 90', min: 90, max: Infinity },
];

const percent = (count, total) => {
    if (!total) return '0%';
    const value = Math.round(count / total * 1000) / 10;
    return `${Number.isInteger(value) ? value : value.toFixed(1)}%`;
};
const pad = value => String(value).padStart(2, '0');
const formatStamp = date => `${pad(date.getHours())}:${pad(date.getMinutes())} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
const avatarOf = member => (member.avatarUrl ? (member.avatarUrl.startsWith('http') ? member.avatarUrl : `${API_ORIGIN}${member.avatarUrl}`) : member.gender === 1 ? '/women.jpg' : '/man.jpg');

function currentAge(member, today) {
    if (!member.birthYear) return null;
    let age = today.getFullYear() - member.birthYear;
    if (member.birthMonth && member.birthDay) {
        const beforeBirthday = today.getMonth() + 1 < member.birthMonth || (today.getMonth() + 1 === member.birthMonth && today.getDate() < member.birthDay);
        if (beforeBirthday) age -= 1;
    }
    return age >= 0 ? age : null;
}

function lifespan(member) {
    if (!member.birthYear || !member.deathYear || member.deathYear < member.birthYear) return null;
    let age = member.deathYear - member.birthYear;
    if (member.birthMonth && member.birthDay && member.deathMonth && member.deathDay) {
        const beforeBirthday = member.deathMonth < member.birthMonth || (member.deathMonth === member.birthMonth && member.deathDay < member.birthDay);
        if (beforeBirthday) age -= 1;
    }
    return age;
}

function memberSummary(list) {
    const generations = list.reduce((result, member) => {
        if (member.generationLevel > 0) result.set(member.generationLevel, [...(result.get(member.generationLevel) || []), member]);
        return result;
    }, new Map());
    const busiest = [...generations.entries()].sort((a, b) => b[1].length - a[1].length || a[0] - b[0])[0];
    return {
        all: list,
        generations,
        busiestGeneration: busiest ? { level: busiest[0], members: busiest[1] } : null,
        alive: list.filter(member => member.isAlive),
        deceased: list.filter(member => !member.isAlive),
    };
}

// Số có thể bấm để xem danh sách người.
function Count({ members, title, onOpen, className = '' }) {
    return <button type="button" className={`st-count ${className}`} disabled={!members.length} onClick={() => onOpen(title, members)} title={members.length ? `Xem ${members.length} người` : undefined}>{members.length}</button>;
}

function Kpi({ label, icon, members, title, onOpen, note, value }) {
    const clickable = Boolean(members && members.length && onOpen);
    const content = <>
        <span className="st-kpi-icon" aria-hidden="true"><Icon name={icon} size={22} /></span>
        <span className="st-kpi-body">
            <span className="st-kpi-label">{label}</span>
            <span className="st-kpi-value">{value ?? members.length}</span>
            {note && <span className="st-kpi-note">{note}</span>}
        </span>
    </>;
    return clickable
        ? <button type="button" className="st-kpi is-click" onClick={() => onOpen(title || label, members)} title={`Xem ${members.length} người`}>{content}</button>
        : <div className="st-kpi">{content}</div>;
}

// Bảng màu cho các lát biểu đồ tròn (xoay màu để các lát kề nhau khác biệt rõ)
const sliceColor = index => `hsl(${(index * 47 + 12) % 360} 58% ${44 + (index % 3) * 7}%)`;

// Biểu đồ tròn tỷ lệ kèm chú giải (số người và %), chú giải dài thì cuộn. Bấm lát hoặc dòng để xem danh sách.
function PieChart({ items, total, onOpen, emptyText, titlePrefix = '' }) {
    const [hover, setHover] = useState(-1);
    const slices = items.map((item, index) => ({ ...item, index, count: item.members.length })).filter(item => item.count > 0);
    if (!slices.length) return <span className="st-muted">{emptyText}</span>;
    const sum = slices.reduce((value, item) => value + item.count, 0);
    const point = value => [50 + 48 * Math.cos(value), 50 + 48 * Math.sin(value)];
    const paths = slices.map((item, position) => {
        const before = slices.slice(0, position).reduce((value, other) => value + other.count, 0);
        const start = -Math.PI / 2 + before / sum * Math.PI * 2;
        const sweep = item.count / sum * Math.PI * 2;
        if (slices.length === 1) return { ...item, circle: true };
        const [x1, y1] = point(start);
        const [x2, y2] = point(start + sweep);
        return { ...item, d: `M50 50 L${x1.toFixed(2)} ${y1.toFixed(2)} A48 48 0 ${sweep > Math.PI ? 1 : 0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z` };
    });
    const label = item => `${titlePrefix}${item.label}`;
    return (
        <div className="st-pie">
            <svg className="st-pie-svg" viewBox="0 0 100 100" role="img" aria-label="Biểu đồ tròn tỷ lệ">
                {paths.map(item => {
                    const props = {
                        key: item.index, fill: sliceColor(item.index), stroke: 'var(--color-surface)', strokeWidth: 1.2,
                        className: `st-pie-slice${hover === item.index ? ' is-hover' : ''}`,
                        onMouseEnter: () => setHover(item.index), onMouseLeave: () => setHover(-1), onClick: () => onOpen(label(item), item.members),
                    };
                    return item.circle
                        ? <circle cx="50" cy="50" r="48" {...props}><title>{`${item.label}: ${item.count} người (${percent(item.count, total)})`}</title></circle>
                        : <path d={item.d} {...props}><title>{`${item.label}: ${item.count} người (${percent(item.count, total)})`}</title></path>;
                })}
            </svg>
            <ul className="st-legend">
                {slices.map(item => (
                    <li key={item.index}>
                        <button type="button" className={hover === item.index ? 'is-hover' : ''} onMouseEnter={() => setHover(item.index)} onMouseLeave={() => setHover(-1)} onClick={() => onOpen(label(item), item.members)}>
                            <i style={{ background: sliceColor(item.index) }} />
                            <span className="st-legend-name">{item.label}</span>
                            <strong>{item.count}</strong>
                            <small>{percent(item.count, total)}</small>
                        </button>
                    </li>
                ))}
            </ul>
        </div>
    );
}

// Tháp dân số: nam bên trái, nữ bên phải, mỗi hàng là một nhóm tuổi (lớn tuổi ở trên)
function AgePyramid({ rows, male, female, unknown, onOpen }) {
    const max = Math.max(...rows.flatMap(row => [row.male.length, row.female.length]), 1);
    return (
        <div className="st-pyramid">
            <div className="st-pyramid-head">
                <span><i className="st-dot is-left" />Nam <Count members={male} title="Nam còn sống" onOpen={onOpen} /></span>
                <span><i className="st-dot is-right" />Nữ <Count members={female} title="Nữ còn sống" onOpen={onOpen} /></span>
            </div>
            {rows.map(row => (
                <div className="st-pyramid-row" key={row.label}>
                    <button type="button" className="st-pyramid-side is-left" disabled={!row.male.length} onClick={() => onOpen(`Nam · ${row.label} tuổi`, row.male)} title={`Nam ${row.label} tuổi: ${row.male.length}`}>
                        <b>{row.male.length || ''}</b>
                        <span className="st-pyramid-bar" style={{ width: `${row.male.length / max * 100}%` }} />
                    </button>
                    <span className="st-pyramid-label">{row.label}</span>
                    <button type="button" className="st-pyramid-side is-right" disabled={!row.female.length} onClick={() => onOpen(`Nữ · ${row.label} tuổi`, row.female)} title={`Nữ ${row.label} tuổi: ${row.female.length}`}>
                        <span className="st-pyramid-bar" style={{ width: `${row.female.length / max * 100}%` }} />
                        <b>{row.female.length || ''}</b>
                    </button>
                </div>
            ))}
            {unknown.length > 0 && <p className="st-footnote">Chưa rõ tuổi hoặc giới tính: <Count members={unknown} title="Chưa rõ tuổi hoặc giới tính" onOpen={onOpen} /> người</p>}
        </div>
    );
}

// Cột theo tháng sinh (dương lịch): mỗi cột là một tháng, cột của tháng hiện tại được tô đậm
function MonthChart({ months, unknown, currentMonth, onOpen }) {
    const max = Math.max(...months.map(list => list.length), 1);
    return (
        <div className="st-months">
            <div className="st-months-grid">
                {months.map((list, index) => (
                    <button type="button" key={index} className={`st-month${index + 1 === currentMonth ? ' is-current' : ''}`} disabled={!list.length} onClick={() => onOpen(`Sinh tháng ${index + 1}`, list)} title={`Tháng ${index + 1}: ${list.length} người`}>
                        <b>{list.length || ''}</b>
                        <span className="st-month-track"><span className="st-month-bar" style={{ height: `${list.length / max * 100}%` }} /></span>
                        <small>T{index + 1}</small>
                    </button>
                ))}
            </div>
            {unknown.length > 0 && <p className="st-footnote">Chưa có tháng sinh: <Count members={unknown} title="Chưa có tháng sinh" onOpen={onOpen} /> người</p>}
        </div>
    );
}

function PersonCard({ caption, item, detail, onOpen }) {
    if (!item) return <div className="st-person"><span className="st-person-caption">{caption}</span><span className="st-muted">Chưa đủ dữ liệu</span></div>;
    return (
        <button type="button" className="st-person is-click" onClick={() => onOpen(item.member.fullName, [item.member])}>
            <span className="st-person-caption">{caption}</span>
            <span className="st-person-body">
                <img src={avatarOf(item.member)} alt="" onError={event => { event.currentTarget.src = item.member.gender === 1 ? '/women.jpg' : '/man.jpg'; }} />
                <span><strong>{item.member.fullName}</strong><small>{detail(item)}</small></span>
            </span>
        </button>
    );
}

const DAY_MS = 24 * 60 * 60 * 1000;
const dayLabel = days => (days === 0 ? 'Hôm nay' : days === 1 ? 'Ngày mai' : `Còn ${days} ngày`);

// Sinh nhật (dương lịch) và ngày giỗ (âm lịch, nếu thiếu thì theo ngày mất dương lịch) trong 3 tháng tới.
function upcomingEvents(members, today) {
    const end = new Date(today.getFullYear(), today.getMonth() + 3, today.getDate());
    const solarMap = new Map();
    const lunarMap = new Map();
    for (let date = new Date(today); date <= end; date = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1)) {
        solarMap.set(`${date.getMonth() + 1}/${date.getDate()}`, date);
        const lunar = solarToLunar(date);
        if (lunar && !lunar.leap && !lunarMap.has(`${lunar.month}/${lunar.day}`)) lunarMap.set(`${lunar.month}/${lunar.day}`, { date, lunar });
    }
    const daysUntil = date => Math.round((date - today) / DAY_MS);
    const birthdays = [];
    const memorials = [];
    members.forEach(member => {
        if (member.isAlive) {
            const date = member.birthMonth && member.birthDay ? solarMap.get(`${member.birthMonth}/${member.birthDay}`) : null;
            if (date) birthdays.push({ member, date, days: daysUntil(date), detail: member.birthYear ? `${date.getFullYear() - member.birthYear} tuổi` : '' });
        } else {
            const hit = member.deathLunarMonth && member.deathLunarDay ? lunarMap.get(`${member.deathLunarMonth}/${member.deathLunarDay}`) : null;
            const date = hit ? hit.date : (member.deathMonth && member.deathDay ? solarMap.get(`${member.deathMonth}/${member.deathDay}`) : null);
            if (date) {
                const years = member.deathYear ? date.getFullYear() - member.deathYear : 0;
                const lunarText = hit ? `âm ${hit.lunar.day}/${hit.lunar.month}` : 'theo ngày mất dương lịch';
                memorials.push({ member, date, days: daysUntil(date), detail: years > 0 ? `Giỗ lần thứ ${years} · ${lunarText}` : lunarText });
            }
        }
    });
    const byDate = (a, b) => a.days - b.days || a.member.fullName.localeCompare(b.member.fullName, 'vi');
    return { birthdays: birthdays.sort(byDate), memorials: memorials.sort(byDate) };
}

// Mỗi người con của cụ tổ (đời 1) là một nhánh; nhánh gồm người đó, con cháu và vợ/chồng của họ.
function branchGroups(data, scopeIds) {
    const children = new Map();
    data.parentChild.forEach(({ parentId, childId }) => children.set(parentId, [...(children.get(parentId) || []), childId]));
    const spouses = new Map();
    data.spouses.forEach(({ husbandId, wifeId }) => {
        spouses.set(husbandId, [...(spouses.get(husbandId) || []), wifeId]);
        spouses.set(wifeId, [...(spouses.get(wifeId) || []), husbandId]);
    });
    const byId = new Map(data.members.map(member => [member.id, member]));
    const founders = data.members.filter(member => member.generationLevel === 1 && !member.isInLaw);
    const heads = [];
    founders.forEach(founder => (children.get(founder.id) || []).forEach(childId => {
        const child = byId.get(childId);
        if (child && !child.isInLaw && !heads.includes(child)) heads.push(child);
    }));
    heads.sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi'));
    const assigned = new Set();
    const groups = heads.map(head => {
        const ids = new Set([head.id]);
        const queue = [head.id];
        while (queue.length) {
            const id = queue.shift();
            (children.get(id) || []).forEach(childId => { if (!ids.has(childId)) { ids.add(childId); queue.push(childId); } });
        }
        [...ids].forEach(id => (spouses.get(id) || []).forEach(spouseId => ids.add(spouseId)));
        const list = [...ids].filter(id => scopeIds.has(id)).map(id => byId.get(id)).filter(Boolean);
        list.forEach(member => assigned.add(member.id));
        return { label: head.fullName, members: list };
    });
    const others = [...scopeIds].filter(id => !assigned.has(id)).map(id => byId.get(id)).filter(Boolean);
    if (others.length) groups.push({ label: 'Cụ tổ & khác', members: others });
    return groups.filter(group => group.members.length);
}

function UpcomingPanel({ events, onOpen }) {
    const [tab, setTab] = useState('birthday');
    const list = tab === 'birthday' ? events.birthdays : events.memorials;
    return (
        <article className="st-panel">
            <h2>3 tháng tới</h2>
            <Tabs variant="pill" size="sm" value={tab} onChange={setTab} aria-label="Sinh nhật hoặc ngày giỗ" items={[
                { value: 'birthday', label: 'Sinh nhật', count: events.birthdays.length },
                { value: 'memorial', label: 'Ngày giỗ', count: events.memorials.length },
            ]} />
            <div className="st-upcoming">
                {list.length ? list.map(item => (
                    <button type="button" key={item.member.id} className="st-upcoming-row" onClick={() => onOpen(item.member.fullName, [item.member])}>
                        <span className="st-upcoming-date"><b>{pad(item.date.getDate())}</b>/{pad(item.date.getMonth() + 1)}</span>
                        <span className="st-upcoming-name"><strong>{item.member.fullName}</strong>{item.detail && <small>{item.detail}</small>}</span>
                        <span className={`st-upcoming-left${item.days <= 7 ? ' is-soon' : ''}`}>{dayLabel(item.days)}</span>
                    </button>
                )) : <span className="st-muted">{tab === 'birthday' ? 'Không có sinh nhật trong 3 tháng tới.' : 'Không có ngày giỗ trong 3 tháng tới.'}</span>}
            </div>
        </article>
    );
}

const MEMBER_COLUMNS = [
    { key: 'fullName', title: 'Họ và tên', sortable: true, mobilePrimary: true, render: member => <span>{member.fullName}{member.isInLaw ? <Badge size="sm" color="accent" shape="rounded" style={{ marginLeft: 6 }}>{member.gender === 1 ? 'Dâu' : 'Rể'}</Badge> : null}</span> },
    { key: 'gender', title: 'Giới tính', sortable: true, render: member => (member.gender === 0 ? 'Nam' : member.gender === 1 ? 'Nữ' : 'Không rõ') },
    { key: 'generationLevel', title: 'Đời', sortable: true, align: 'center', render: member => member.generationLevel || '—' },
    { key: 'birthYear', title: 'Năm sinh', sortable: true, align: 'center', render: member => member.birthYear || '—' },
    { key: 'isAlive', title: 'Trạng thái', sortable: true, sortValue: member => (member.isAlive ? 0 : 1), render: member => <Badge size="sm" dot color={member.isAlive ? 'success' : 'neutral'}>{member.isAlive ? 'Còn sống' : `Đã mất${member.deathYear ? ` (${member.deathYear})` : ''}`}</Badge> },
];

function MemberListModal({ title, members, onClose }) {
    const [search, setSearch] = useState('');
    const needle = normalizeText(search);
    const rows = needle ? members.filter(member => normalizeText(member.fullName).includes(needle)) : members;
    return (
        <ModalShell open={Boolean(title)} onClose={() => { setSearch(''); onClose(); }} size="lg" title={title} subtitle={`${members.length} người`} icon={<Icon name="users" />} mobileSheet>
            <DataTable
                columns={MEMBER_COLUMNS}
                data={rows}
                pageSize={15}
                dense
                emptyTitle="Không có thành viên phù hợp"
                toolbar={members.length > 8 && <div style={{ width: 260, maxWidth: '100%' }}><TextField size="sm" icon={<Icon name="search" />} placeholder="Tìm theo tên" value={search} onChange={event => setSearch(event.target.value)} aria-label="Tìm thành viên" /></div>}
            />
        </ModalShell>
    );
}

export default function Statistics() {
    const [data, setData] = useState({ treeName: '', members: [], parentChild: [], spouses: [] });
    const [rootId, setRootId] = useState('');
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [stamp, setStamp] = useState(() => new Date());
    const [modal, setModal] = useState({ title: '', members: [] });

    const fetchData = () => memberService.getStatistics()
        .then(result => { setData(result); setStamp(new Date()); setError(''); })
        .catch(exception => setError(exception.response?.data?.message || 'Không thể tải dữ liệu thống kê.'))
        .finally(() => setLoading(false));
    const load = () => { setLoading(true); return fetchData(); };
    useEffect(() => { Promise.resolve().then(fetchData); }, []);

    // Phạm vi thống kê: toàn bộ, hoặc một thành viên + con cháu + vợ/chồng của họ.
    const members = useMemo(() => {
        if (!rootId) return data.members;
        const children = new Map();
        data.parentChild.forEach(({ parentId, childId }) => children.set(parentId, [...(children.get(parentId) || []), childId]));
        const spouses = new Map();
        data.spouses.forEach(({ husbandId, wifeId }) => {
            spouses.set(husbandId, [...(spouses.get(husbandId) || []), wifeId]);
            spouses.set(wifeId, [...(spouses.get(wifeId) || []), husbandId]);
        });
        const descendants = new Set([rootId]);
        const queue = [rootId];
        while (queue.length) {
            const id = queue.shift();
            (children.get(id) || []).forEach(childId => { if (!descendants.has(childId)) { descendants.add(childId); queue.push(childId); } });
        }
        const scope = new Set(descendants);
        descendants.forEach(id => (spouses.get(id) || []).forEach(spouseId => scope.add(spouseId)));
        return data.members.filter(member => scope.has(member.id));
    }, [data, rootId]);

    const stats = useMemo(() => {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const bloodline = members.filter(member => !member.isInLaw);
        const inLaws = members.filter(member => member.isInLaw);
        const alive = members.filter(member => member.isAlive);
        const withAge = alive.map(member => ({ member, age: currentAge(member, today) }));
        const known = withAge.filter(item => item.age !== null).sort((a, b) => b.age - a.age);
        const lived = members.filter(member => !member.isAlive).map(member => ({ member, age: lifespan(member) })).filter(item => item.age !== null).sort((a, b) => b.age - a.age);
        const all = memberSummary(members);
        return {
            all,
            bloodline: memberSummary(bloodline),
            gender: { male: members.filter(m => m.gender === 0), female: members.filter(m => m.gender === 1), unknown: members.filter(m => m.gender !== 0 && m.gender !== 1) },
            bloodGender: { male: bloodline.filter(m => m.gender === 0), female: bloodline.filter(m => m.gender === 1) },
            unverified: members.filter(member => !member.isInfoVerified),
            newThisYear: members.filter(member => member.createdAt && new Date(member.createdAt).getFullYear() === today.getFullYear()).length,
            branches: branchGroups(data, new Set(members.map(member => member.id))),
            upcoming: upcomingEvents(members, today),
            inLaws: { sonsInLaw: inLaws.filter(m => m.gender === 0), daughtersInLaw: inLaws.filter(m => m.gender === 1) },
            aliveCount: alive.length,
            pyramid: AGE_BUCKETS.map(bucket => {
                const inBucket = withAge.filter(item => item.age !== null && item.age >= bucket.min && item.age <= bucket.max).map(item => item.member);
                return { label: bucket.label, male: inBucket.filter(member => member.gender === 0), female: inBucket.filter(member => member.gender === 1) };
            }).reverse(),
            birthMonths: Array.from({ length: 12 }, (_, index) => members.filter(member => member.birthMonth === index + 1)),
            birthMonthUnknown: members.filter(member => !member.birthMonth),
            currentMonth: today.getMonth() + 1,
            aliveMale: alive.filter(member => member.gender === 0),
            aliveFemale: alive.filter(member => member.gender === 1),
            ageUnknown: alive.filter(member => currentAge(member, today) === null || (member.gender !== 0 && member.gender !== 1)),
            generations: [...all.generations.entries()].sort((a, b) => a[0] - b[0]).map(([level, list]) => ({ label: `Đời ${level}`, members: list })),
            oldest: known[0] || null,
            youngest: known[known.length - 1] || null,
            longestLived: lived[0] || null,
        };
    }, [members, data]);

    const open = (title, list) => setModal({ title, members: list });
    const sortedMembers = useMemo(() => [...data.members].filter(member => !member.isInLaw).sort((a, b) => (a.generationLevel || 99) - (b.generationLevel || 99) || a.fullName.localeCompare(b.fullName, 'vi')), [data.members]);
    const familyLabel = data.treeName || 'dòng họ';

    const exportExcel = () => {
        const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
        const table = (title, headers, rows) => `<h2>${escapeHtml(title)}</h2><table><thead><tr>${headers.map(header => `<th>${escapeHtml(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
        const gender = value => value === 0 ? 'Nam' : value === 1 ? 'Nữ' : 'Không rõ';
        const s = stats;
        const report = [
            table('Thống kê thành viên', ['Chỉ số', 'Toàn bộ', `Con cháu họ ${familyLabel}`], [
                ['Tổng số thành viên', s.all.all.length, s.bloodline.all.length],
                ['Số đời', s.all.generations.size, s.bloodline.generations.size],
                ['Đời nhiều thành viên nhất', s.all.busiestGeneration ? `Đời ${s.all.busiestGeneration.level} (${s.all.busiestGeneration.members.length})` : '', s.bloodline.busiestGeneration ? `Đời ${s.bloodline.busiestGeneration.level} (${s.bloodline.busiestGeneration.members.length})` : ''],
                ['Còn sống', s.all.alive.length, s.bloodline.alive.length],
                ['Đã mất', s.all.deceased.length, s.bloodline.deceased.length],
            ]),
            table('Giới tính', ['Nhóm', 'Nam', 'Nữ', 'Không rõ'], [
                ['Toàn bộ', s.gender.male.length, s.gender.female.length, s.gender.unknown.length],
                [`Con cháu họ ${familyLabel}`, s.bloodGender.male.length, s.bloodGender.female.length, ''],
            ]),
            table('Dâu rể', ['Nhóm', 'Số người'], [['Rể', s.inLaws.sonsInLaw.length], ['Dâu', s.inLaws.daughtersInLaw.length]]),
            table('Độ tuổi (người còn sống)', ['Nhóm tuổi', 'Nam', 'Nữ'], [...s.pyramid].reverse().map(bucket => [bucket.label, bucket.male.length, bucket.female.length])),
            table('Phân bố theo đời', ['Đời', 'Số thành viên'], s.generations.map(item => [item.label, item.members.length])),
            table('Danh sách thành viên', ['Họ và tên', 'Giới tính', 'Đời', 'Năm sinh', 'Năm mất', 'Trạng thái'], members.map(member => [member.fullName, gender(member.gender), member.generationLevel || '', member.birthYear || '', member.deathYear || '', member.isAlive ? 'Còn sống' : 'Đã mất']))
        ].join('');
        const html = `<html><head><meta charset="UTF-8"><style>body{font-family:Arial,sans-serif}h1{color:#b5451b}h2{margin-top:22px;color:#3b6978}table{border-collapse:collapse;margin-bottom:18px;min-width:420px}th,td{border:1px solid #d8d0c5;padding:7px 10px;text-align:left}th{background:#f5f1ea;font-weight:bold}</style></head><body><h1>Thống kê dòng họ</h1><p>Thời điểm thống kê: ${escapeHtml(formatStamp(stamp))} · Âm lịch: ${escapeHtml(formatLunarDate(stamp))}</p>${report}</body></html>`;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff) + html], { type: 'application/vnd.ms-excel;charset=utf-8' }));
        link.download = 'thong-ke-dong-ho.xls';
        link.click();
        URL.revokeObjectURL(link.href);
    };

    const s = stats;
    return <div className="page"><Navbar /><main className="page-content st-page">
        <header className="st-header">
            <div className="st-title">
                <h1>Thống kê chung</h1>
                <span className="st-stamp">Thời điểm: {formatStamp(stamp)}{rootId ? ' · Đang lọc theo nhánh' : ''}</span>
            </div>
            <div className="st-header-actions">
                <div className="st-scope">
                    <Select size="sm" aria-label="Chọn từ thành viên" searchable clearable placeholder="Tất cả thành viên" options={toMemberOptions(sortedMembers)} value={rootId} onChange={value => setRootId(value ? String(value) : '')} />
                </div>
                <Button size="sm" variant="outline" color="neutral" icon={<Icon name="refresh" />} onClick={load} loading={loading}>Làm mới</Button>
                <Button size="sm" variant="outline" color="neutral" icon={<Icon name="download" />} disabled={loading} onClick={exportExcel}>Xuất Excel</Button>
            </div>
        </header>
        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={load}>Thử lại</Button>}>{error}</Alert>}
        {loading ? <div className="statistics-loading" style={{ display: 'flex', justifyContent: 'center', color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tổng hợp dữ liệu" /></div> : <>
            <section className="st-kpis">
                <Kpi label="Tổng thành viên" icon="users" members={s.all.all} onOpen={open} note={s.newThisYear ? `Thêm ${s.newThisYear} thành viên mới năm nay` : 'Chưa thêm thành viên mới năm nay'} />
                <Kpi label="Số đời" icon="tree" value={s.all.generations.size} note={s.all.busiestGeneration ? `Đông nhất: đời ${s.all.busiestGeneration.level} (${s.all.busiestGeneration.members.length} người)` : ''} />
                <Kpi label="Còn sống" icon="heart" members={s.all.alive} onOpen={open} note={percent(s.all.alive.length, s.all.all.length)} />
                <Kpi label="Đã mất" icon="grave" members={s.all.deceased} onOpen={open} note={percent(s.all.deceased.length, s.all.all.length)} />
                <Kpi label="Thiếu thông tin" icon="warning" title="Thành viên chưa xác nhận đủ thông tin" members={s.unverified} onOpen={open} note={s.unverified.length ? 'Chưa xác nhận đủ thông tin' : 'Đã xác nhận đủ cho tất cả'} />
            </section>

            <section className="st-grid">
                <article className="st-panel">
                    <h2>Phân bố theo đời</h2>
                    <PieChart items={s.generations} total={members.length} onOpen={open} emptyText="Chưa có dữ liệu đời." />
                </article>

                <article className="st-panel">
                    <h2>Phân bố theo chi nhánh <small>(con của cụ tổ)</small></h2>
                    <PieChart items={s.branches} total={members.length} onOpen={open} titlePrefix="Nhánh " emptyText="Chưa có nhánh (cần có cụ tổ ở đời 1 và con ở đời 2)." />
                </article>

                <UpcomingPanel events={s.upcoming} onOpen={open} />

                <article className="st-panel">
                    <h2>Tháp độ tuổi <small>(còn sống · {s.aliveCount} người)</small></h2>
                    <AgePyramid rows={s.pyramid} male={s.aliveMale} female={s.aliveFemale} unknown={s.ageUnknown} onOpen={open} />
                </article>

                <article className="st-panel">
                    <h2>Sinh theo tháng <small>(dương lịch)</small></h2>
                    <MonthChart months={s.birthMonths} unknown={s.birthMonthUnknown} currentMonth={s.currentMonth} onOpen={open} />
                </article>

                <article className="st-panel">
                    <h2>Thống kê đặc biệt</h2>
                    <PersonCard caption="Lớn tuổi nhất" item={s.oldest} detail={item => `${item.age} tuổi · đời ${item.member.generationLevel || '?'}`} onOpen={open} />
                    <PersonCard caption="Nhỏ tuổi nhất" item={s.youngest} detail={item => `${item.age} tuổi · đời ${item.member.generationLevel || '?'}`} onOpen={open} />
                    <PersonCard caption="Hưởng thọ cao nhất" item={s.longestLived} detail={item => `${item.age} tuổi · đời ${item.member.generationLevel || '?'}`} onOpen={open} />
                </article>
            </section>
        </>}
        <MemberListModal title={modal.title} members={modal.members} onClose={() => setModal({ title: '', members: [] })} />
    </main></div>;
}
