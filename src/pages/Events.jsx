import { useEffect, useMemo, useState } from 'react';
import Navbar from '../components/Navbar';
import eventService from '../services/eventService';
import galleryService from '../services/galleryService';
import memberService from '../services/memberService';
import masterDataService from '../services/masterDataService';
import { useFamilyTree } from '../contexts/FamilyTreeContext';
import EventAlbumModal from '../components/EventAlbumModal';
import useGalleryQuota from '../hooks/useGalleryQuota';
import {
    CALENDAR, RECURRENCE, describeSchedule, formatLunarParts,
    getOccurrences, lunarOf, nextOccurrence, parseEventDate, recurrenceOf,
} from '../utils/eventSchedule';
import { useMasterOptions, optionName } from '../utils/masterOptions';
import { toMemberOptions } from '../utils/memberOptions';
import {
    Alert, Badge, Button, DataTable, DatePicker, FileInput, Icon, ModalShell, Select, Tabs, TextField, useFeedback,
} from '../components/ui';
import '../styles/events.css';

const WEEKDAYS = ['Chủ nhật', 'Thứ hai', 'Thứ ba', 'Thứ tư', 'Thứ năm', 'Thứ sáu', 'Thứ bảy'];
const pad = value => String(value).padStart(2, '0');
const toInput = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const sameDay = (a, b) => !!a && !!b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const dayKey = date => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
const formatDay = date => (date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : '—');
const normalize = text => (text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

const emptyForm = { title: '', eventType: '', eventDate: '', endDate: '', memberId: '', description: '', location: '', recurrenceType: RECURRENCE.NONE, calendarType: CALENDAR.SOLAR };

function EventModal({ event, initialDate, members, eventTypes, repeatOptions, calendarOptions, saving, error, onClose, onSave }) {
    const [form, setForm] = useState(() => event
        ? { title: event.title, eventType: event.eventType, eventDate: event.eventDate?.slice(0, 10), endDate: event.endDate?.slice(0, 10) || '', memberId: event.memberId || '', description: event.description || '', location: event.location || '', recurrenceType: recurrenceOf(event), calendarType: event.calendarType ?? CALENDAR.SOLAR }
        : { ...emptyForm, eventType: eventTypes[0]?.dataValue || '', eventDate: initialDate || '' });
    const [files, setFiles] = useState([]);
    const quota = useGalleryQuota();
    const existingImages = event?.images?.length ?? 0;
    const allowedImages = quota.remainingForEvent(existingImages);
    const update = (key, value) => setForm(current => ({ ...current, [key]: value }));
    const solarDate = parseEventDate(form.eventDate);
    const lunar = solarDate ? lunarOf(solarDate) : null;
    const endBeforeStart = form.endDate && form.eventDate && form.endDate < form.eventDate;

    const scheduleHint = (() => {
        if (!solarDate || form.recurrenceType === RECURRENCE.NONE) return '';
        if (form.calendarType === CALENDAR.LUNAR) {
            return form.recurrenceType === RECURRENCE.MONTHLY
                ? `Diễn ra vào ngày ${lunar?.day} âm lịch hằng tháng.`
                : `Diễn ra vào ngày ${lunar?.day}/${lunar?.month} âm lịch hằng năm.`;
        }
        return form.recurrenceType === RECURRENCE.MONTHLY
            ? `Diễn ra vào ngày ${solarDate.getDate()} dương lịch hằng tháng.`
            : `Diễn ra vào ngày ${solarDate.getDate()}/${solarDate.getMonth() + 1} dương lịch hằng năm.`;
    })();

    const typeOptions = [
        ...(event && !eventTypes.some(type => type.dataValue === event.eventType) ? [{ value: event.eventType, label: `${event.eventType} (đã ngừng sử dụng)` }] : []),
        ...eventTypes.map(type => ({ value: type.dataValue, label: type.name })),
    ];

    const submit = submitEvent => {
        submitEvent.preventDefault();
        if (!form.title.trim() || !form.eventType || !form.eventDate || endBeforeStart) return;
        onSave({
            ...form,
            endDate: form.endDate || null,
            memberId: form.memberId || null,
            location: form.location.trim() || null,
            recurrenceType: Number(form.recurrenceType),
            calendarType: Number(form.calendarType),
            isRecurringYearly: Number(form.recurrenceType) === RECURRENCE.YEARLY,
            lunarDay: lunar?.day ?? null,
            lunarMonth: lunar?.month ?? null,
            lunarYear: lunar?.year ?? null,
            isLunarLeapMonth: !!lunar?.leap,
        }, files);
    };

    return (
        <ModalShell
            open
            onClose={onClose}
            as="form"
            onSubmit={submit}
            size="lg"
            title={event ? 'Chỉnh sửa sự kiện' : 'Thêm sự kiện'}
            icon={<Icon name="calendar" />}
            busy={saving}
            mobileSheet
            footer={<>
                <Button variant="outline" color="neutral" onClick={onClose} disabled={saving}>Hủy</Button>
                <Button type="submit" loading={saving} disabled={!form.title.trim() || !form.eventType || !form.eventDate || endBeforeStart}>
                    {saving && files.length ? 'Đang lưu & tải ảnh...' : event ? 'Cập nhật' : 'Thêm sự kiện'}
                </Button>
            </>}
        >
            <div className="ui-form-grid">
                {error && <Alert variant="error" compact className="ui-span-all">{error}</Alert>}
                <TextField fieldClassName="ui-span-all" label="Tên sự kiện" required value={form.title} onChange={e => update('title', e.target.value)} placeholder="VD: Giỗ tổ, Họp họ đầu xuân..." data-autofocus />
                <Select label="Loại sự kiện" required placeholder="Chọn loại sự kiện" options={typeOptions} value={form.eventType} onChange={value => update('eventType', value)} />
                <Select label="Thành viên" searchable clearable placeholder="Toàn dòng họ" options={toMemberOptions(members)} value={form.memberId} onChange={value => update('memberId', value)} helperText="Để trống nếu là sự kiện chung của dòng họ." />
                <DatePicker label="Ngày bắt đầu (dương lịch)" required value={form.eventDate} onChange={value => update('eventDate', value)} helperText={lunar ? `Âm lịch: ${formatLunarParts(lunar)}` : 'Chọn ngày dương để quy đổi âm lịch'} />
                <DatePicker label="Ngày kết thúc" value={form.endDate} min={form.eventDate || undefined} onChange={value => update('endDate', value)} error={endBeforeStart ? 'Ngày kết thúc phải sau ngày bắt đầu.' : undefined} />
                <div className="ui-field">
                    <span className="ui-field__label">Diễn ra theo</span>
                    <Tabs
                        variant="pill"
                        fullWidth
                        value={form.calendarType}
                        onChange={value => update('calendarType', value)}
                        aria-label="Diễn ra theo lịch"
                        items={calendarOptions.map(option => ({ value: Number(option.dataValue), label: option.name }))}
                    />
                </div>
                <Select label="Kiểu lặp lại" options={repeatOptions.map(option => ({ value: Number(option.dataValue), label: option.name }))} value={form.recurrenceType} onChange={value => update('recurrenceType', Number(value))} />
                {scheduleHint && <Alert className="ui-span-all" variant="info" compact icon={<Icon name="refresh" size={18} />}>{scheduleHint}</Alert>}
                <TextField fieldClassName="ui-span-all" label="Địa điểm tổ chức" maxLength={500} icon={<Icon name="map-pin" />} placeholder="VD: Nhà thờ họ, thôn Đông, xã ..." value={form.location} onChange={e => update('location', e.target.value)} />
                <TextField fieldClassName="ui-span-all" label="Mô tả" multiline value={form.description} onChange={e => update('description', e.target.value)} />
                <FileInput
                    className="ui-span-all"
                    label="Ảnh sự kiện"
                    multiple
                    compact
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    value={files}
                    onChange={setFiles}
                    maxFiles={Math.max(1, allowedImages)}
                    disabled={allowedImages === 0}
                    hint={allowedImages === 0
                        ? `Sự kiện đã đủ ${quota.perEventLimit} ảnh. Xóa bớt trong album để thêm mới.`
                        : `Thêm vào album sự kiện · tối đa ${quota.perEventLimit} ảnh/sự kiện, còn thêm được ${allowedImages} ảnh`}
                />
            </div>
        </ModalShell>
    );
}

function MonthCalendar({ year, month, occurrencesByDay, today, selectedDay, onPickDay }) {
    const offset = new Date(year, month, 1).getDay();
    const cells = Array.from({ length: Math.ceil((offset + new Date(year, month + 1, 0).getDate()) / 7) * 7 }, (_, index) => new Date(year, month, index - offset + 1));
    return <div className="ev-month">
        {WEEKDAYS.map(day => <div key={day} className="ev-month-weekday">{day}</div>)}
        {cells.map(date => {
            const inMonth = date.getMonth() === month;
            const lunar = lunarOf(date);
            const items = occurrencesByDay.get(dayKey(date)) || [];
            const weekend = date.getDay() === 0 || date.getDay() === 6;
            return <button
                type="button"
                key={dayKey(date)}
                className={`ev-day${inMonth ? '' : ' is-outside'}${weekend ? ' is-weekend' : ''}${sameDay(date, today) ? ' is-today' : ''}${sameDay(date, selectedDay) ? ' is-selected' : ''}${items.length ? ' has-event' : ''}`}
                onClick={() => onPickDay(date)}
                title={items.map(item => item.title).join('\n') || undefined}
            >
                <span className="ev-day-solar">{lunar?.day === 1 && inMonth && date.getDate() === 1 ? `${pad(date.getDate())}/${pad(month + 1)}` : pad(date.getDate())}</span>
                {items.slice(0, 2).map(item => <span key={item.id} className={`ev-day-chip ev-chip--${item.eventType}`}>{item.title}</span>)}
                {items.length > 2 && <span className="ev-day-more">+{items.length - 2}</span>}
                <span className={`ev-day-lunar${lunar?.day === 1 ? ' is-first' : ''}`}>{lunar?.day === 1 ? `${lunar.day}/${lunar.month}` : lunar?.day}</span>
            </button>;
        })}
    </div>;
}

function YearCalendar({ year, occurrencesByDay, today, onPickMonth }) {
    return <div className="ev-year">
        {Array.from({ length: 12 }, (_, month) => {
            const offset = new Date(year, month, 1).getDay();
            const count = new Date(year, month + 1, 0).getDate();
            let total = 0;
            for (let day = 1; day <= count; day += 1) total += (occurrencesByDay.get(dayKey(new Date(year, month, day))) || []).length;
            return <button type="button" key={month} className="ev-year-month" onClick={() => onPickMonth(month)}>
                <span className="ev-year-title"><strong>Tháng {month + 1}</strong>{total > 0 && <em>{total}</em>}</span>
                <span className="ev-year-grid">
                    {['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'].map(day => <span key={day} className="ev-year-weekday">{day}</span>)}
                    {Array.from({ length: offset }, (_, index) => <span key={`blank-${index}`} />)}
                    {Array.from({ length: count }, (_, index) => {
                        const date = new Date(year, month, index + 1);
                        const has = (occurrencesByDay.get(dayKey(date)) || []).length > 0;
                        return <span key={index} className={`ev-year-day${has ? ' has-event' : ''}${sameDay(date, today) ? ' is-today' : ''}`}>{index + 1}</span>;
                    })}
                </span>
            </button>;
        })}
    </div>;
}

export default function Events() {
    const { hasPermission } = useFamilyTree();
    const { toast, confirm } = useFeedback();
    const canManage = hasPermission('event.manage');
    const repeatOptions = useMasterOptions('REPEAT');
    const calendarOptions = useMasterOptions('CALENDAR');
    const statusOptions = useMasterOptions('EVT_STATUS');
    const [events, setEvents] = useState([]);
    const [members, setMembers] = useState([]);
    const [eventTypes, setEventTypes] = useState([]);
    const [album, setAlbum] = useState(null);
    const [editing, setEditing] = useState(null);
    const [initialDate, setInitialDate] = useState('');
    const [open, setOpen] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [formError, setFormError] = useState('');
    const [loading, setLoading] = useState(true);
    const [view, setView] = useState('month');
    const today = useMemo(() => { const now = new Date(); return new Date(now.getFullYear(), now.getMonth(), now.getDate()); }, []);
    const [cursor, setCursor] = useState(() => ({ year: today.getFullYear(), month: today.getMonth() }));
    const [selectedDay, setSelectedDay] = useState(null);
    const [filters, setFilters] = useState({ search: '', calendar: '', repeat: '', status: '' });

    // Danh sách thành viên chỉ dùng để gắn vào sự kiện; người không có quyền xem thành viên vẫn xem được sự kiện.
    const load = () => Promise.all([eventService.getEvents(), canManage ? memberService.getMembers().catch(() => []) : Promise.resolve([]), masterDataService.getOptions('EVT')])
        .then(([eventData, memberData, typeData]) => { setEvents(eventData); setMembers(memberData); setEventTypes(typeData); setError(''); })
        .catch(exception => setError(exception.response?.data?.message || 'Không thể tải sự kiện.'))
        .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
    useEffect(() => { load(); }, []);

    const typeName = value => eventTypes.find(type => type.dataValue === value)?.name || value;

    const occurrencesByDay = useMemo(() => {
        const start = view === 'year' ? new Date(cursor.year, 0, 1) : new Date(cursor.year, cursor.month, -6);
        const end = view === 'year' ? new Date(cursor.year, 11, 31) : new Date(cursor.year, cursor.month + 1, 7);
        const map = new Map();
        events.forEach(item => getOccurrences(item, start, end).forEach(date => {
            const key = dayKey(date);
            map.set(key, [...(map.get(key) || []), item]);
        }));
        return map;
    }, [events, cursor, view]);

    // Lần diễn ra kế tiếp (cho cột trạng thái / thời gian)
    const rows = useMemo(() => events.map(item => {
        const next = nextOccurrence(item, today, 3660);
        const end = item.endDate ? parseEventDate(item.endDate) : null;
        const upcoming = !!next || (end && end >= today);
        return { ...item, next, upcoming };
    }), [events, today]);

    const filtered = useMemo(() => {
        const keyword = normalize(filters.search.trim());
        const dayIds = selectedDay ? new Set((occurrencesByDay.get(dayKey(selectedDay)) || []).map(item => item.id)) : null;
        return rows.filter(item =>
            (!keyword || normalize(`${item.title} ${item.location || ''} ${item.memberName || ''}`).includes(keyword))
            && (!filters.calendar || String(item.calendarType ?? 0) === String(filters.calendar))
            && (!filters.repeat || String(recurrenceOf(item)) === String(filters.repeat))
            && (!filters.status || (filters.status === 'upcoming' ? item.upcoming : !item.upcoming))
            && (!dayIds || dayIds.has(item.id)))
            .sort((a, b) => (a.next && b.next ? a.next - b.next : a.next ? -1 : b.next ? 1 : String(b.eventDate).localeCompare(String(a.eventDate))));
    }, [rows, filters, selectedDay, occurrencesByDay]);

    const setFilter = (key, value) => setFilters(current => ({ ...current, [key]: value }));

    const save = async (form, files) => {
        setSaving(true); setFormError('');
        try {
            const result = editing ? await eventService.updateEvent(editing.id, form) : await eventService.createEvent(form);
            const id = editing?.id || result.id;
            for (const file of files) {
                const data = new FormData();
                data.append('file', file);
                data.append('eventId', id);
                await galleryService.upload(data);
            }
            toast.success(editing ? 'Đã cập nhật sự kiện.' : `Đã thêm sự kiện${files.length ? ` kèm ${files.length} ảnh` : ''}.`);
            setOpen(false);
            setEditing(null);
            await load();
        } catch (exception) {
            setFormError(exception.response?.data?.message || 'Không thể lưu sự kiện.');
        } finally {
            setSaving(false);
        }
    };

    const remove = async item => {
        if (!item) return;
        const ok = await confirm({
            variant: 'danger',
            title: 'Xóa sự kiện?',
            message: <>Xóa <b>{item.title}</b>{item.images?.length ? ` cùng ${item.images.length} ảnh trong album` : ''}.</>,
            confirmText: 'Xóa',
            onConfirm: () => eventService.deleteEvent(item.id),
        });
        if (!ok) return;
        toast.success('Đã xóa sự kiện.');
        await load();
    };

    const refreshAlbum = async () => {
        const data = await eventService.getEvents();
        setEvents(data);
        if (album) setAlbum(data.find(item => item.id === album.id) || null);
    };

    const openCreate = () => { setEditing(null); setFormError(''); setInitialDate(selectedDay ? toInput(selectedDay) : ''); setOpen(true); };
    const openEdit = item => { if (!item) return; setEditing(item); setFormError(''); setOpen(true); };
    const pickDay = date => { setSelectedDay(current => (sameDay(current, date) ? null : date)); if (date.getMonth() !== cursor.month) setCursor({ year: date.getFullYear(), month: date.getMonth() }); };
    const shift = delta => setCursor(current => view === 'year'
        ? { ...current, year: current.year + delta }
        : { year: new Date(current.year, current.month + delta, 1).getFullYear(), month: new Date(current.year, current.month + delta, 1).getMonth() });
    const goToday = () => { setCursor({ year: today.getFullYear(), month: today.getMonth() }); setSelectedDay(today); };

    const exportExcel = () => {
        const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        const header = ['STT', 'Tên sự kiện', 'Loại sự kiện', 'Loại lịch', 'Ngày bắt đầu', 'Ngày âm', 'Ngày kết thúc', 'Kiểu lặp lại', 'Lần tới', 'Địa điểm', 'Thành viên', 'Mô tả'];
        const body = filtered.map((item, index) => {
            const start = parseEventDate(item.eventDate);
            return [index + 1, item.title, typeName(item.eventType), optionName(calendarOptions, item.calendarType ?? 0), formatDay(start), start ? formatLunarParts(lunarOf(start)) : '', item.endDate ? formatDay(parseEventDate(item.endDate)) : '', optionName(repeatOptions, recurrenceOf(item)), item.next ? formatDay(item.next) : '', item.location || '', item.memberName || 'Toàn dòng họ', item.description || ''];
        });
        const html = `<html><head><meta charset="UTF-8"><style>table{border-collapse:collapse}th,td{border:1px solid #d8d0c5;padding:6px 9px}th{background:#f5f1ea}</style></head><body><h2>Sự kiện dòng họ</h2><table><thead><tr>${header.map(cell => `<th>${escapeHtml(cell)}</th>`).join('')}</tr></thead><tbody>${body.map(row => `<tr>${row.map(cell => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></body></html>`;
        const link = document.createElement('a');
        link.href = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff) + html], { type: 'application/vnd.ms-excel;charset=utf-8' }));
        link.download = 'su-kien-dong-ho.xls';
        link.click();
        URL.revokeObjectURL(link.href);
        toast.success(`Đã xuất ${filtered.length} sự kiện.`);
    };

    const years = Array.from({ length: 21 }, (_, index) => today.getFullYear() - 10 + index);
    const yearOptions = (years.includes(cursor.year) ? years : [...years, cursor.year].sort()).map(year => ({ value: year, label: String(year) }));
    const lunarTitle = (() => { const lunar = lunarOf(new Date(cursor.year, cursor.month, 15)); return lunar ? `Âm lịch tháng ${lunar.month}${lunar.leap ? ' nhuận' : ''} · ${lunar.year}` : ''; })();
    const hasFilter = Boolean(filters.search || filters.calendar || filters.repeat || filters.status || selectedDay);
    const clearFilters = () => { setFilters({ search: '', calendar: '', repeat: '', status: '' }); setSelectedDay(null); };

    const columns = [
        {
            key: 'title', title: 'Tên sự kiện', sortable: true, mobilePrimary: true,
            render: item => <div><strong>{item.title}</strong><span className="ev-sub"><i className={`ev-type-dot ev-chip--${item.eventType}`} />{typeName(item.eventType)}{item.memberName ? ` · ${item.memberName}` : ''}</span></div>,
        },
        { key: 'calendarType', title: 'Loại lịch', render: item => optionName(calendarOptions, item.calendarType ?? 0) },
        {
            key: 'eventDate', title: 'Bắt đầu', sortable: true,
            render: item => { const start = parseEventDate(item.eventDate); return <div>{formatDay(start)}<span className="ev-sub">Âm: {start ? formatLunarParts(lunarOf(start)) : '—'}</span></div>; },
        },
        { key: 'endDate', title: 'Kết thúc', hideOnMobile: true, render: item => (item.endDate ? formatDay(parseEventDate(item.endDate)) : '—') },
        { key: 'location', title: 'Địa điểm', className: 'ev-location', render: item => item.location || '—' },
        {
            key: 'repeat', title: 'Lặp lại',
            render: item => <div>
                {optionName(repeatOptions, recurrenceOf(item))}
                {recurrenceOf(item) !== RECURRENCE.NONE && <span className="ev-sub" title={describeSchedule(item)}>{item.next ? `Lần tới: ${formatDay(item.next)}` : describeSchedule(item)}</span>}
                <Badge size="sm" dot color={item.upcoming ? 'success' : 'neutral'} style={{ marginTop: 4 }}>{optionName(statusOptions, item.upcoming ? 'upcoming' : 'past')}</Badge>
            </div>,
        },
        {
            key: 'actions', title: '', align: 'right',
            render: item => <div className="ui-actions-cell">
                {item.images?.length > 0 && <Button size="sm" variant="soft" color="secondary" icon={<Icon name="images" />} title="Xem album ảnh" onClick={() => setAlbum(item)}>{item.images.length}</Button>}
                {canManage && <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title="Chỉnh sửa" onClick={() => openEdit(item)} />}
                {canManage && <Button size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title="Xóa" onClick={() => remove(item)} />}
            </div>,
        },
    ];

    return <div className="page"><Navbar /><main className="page-content ev-page">
        {error && <Alert variant="error" style={{ marginBottom: 16 }} action={<Button size="sm" variant="soft" color="danger" onClick={() => { setLoading(true); load(); }}>Thử lại</Button>}>{error}</Alert>}
        <div className="ev-layout">
            <aside className="ev-calendar card">
                <div className="ev-calendar-selects">
                    <Select size="sm" label="Năm" options={yearOptions} value={cursor.year} onChange={value => setCursor(current => ({ ...current, year: Number(value) }))} />
                    {view === 'month' && <Select size="sm" label="Tháng" options={Array.from({ length: 12 }, (_, month) => ({ value: month, label: `Tháng ${month + 1}` }))} value={cursor.month} onChange={value => setCursor(current => ({ ...current, month: Number(value) }))} />}
                </div>
                <div className="ev-calendar-head">
                    <Button size="sm" variant="outline" color="neutral" iconOnly icon={<Icon name="chevronLeft" />} title={view === 'year' ? 'Năm trước' : 'Tháng trước'} onClick={() => shift(-1)} />
                    <div><strong>{view === 'year' ? `NĂM ${cursor.year}` : `THÁNG ${cursor.month + 1} - ${cursor.year}`}</strong>{view === 'month' && <small>{lunarTitle}</small>}</div>
                    <Button size="sm" variant="outline" color="neutral" iconOnly icon={<Icon name="chevronRight" />} title={view === 'year' ? 'Năm sau' : 'Tháng sau'} onClick={() => shift(1)} />
                    <Button size="sm" onClick={goToday}>Hôm nay</Button>
                </div>
                {view === 'month'
                    ? <MonthCalendar year={cursor.year} month={cursor.month} occurrencesByDay={occurrencesByDay} today={today} selectedDay={selectedDay} onPickDay={pickDay} />
                    : <YearCalendar year={cursor.year} occurrencesByDay={occurrencesByDay} today={today} onPickMonth={month => { setCursor(current => ({ ...current, month })); setView('month'); }} />}
                <div className="ev-calendar-foot">
                    <span>Chế độ hiển thị</span>
                    <Tabs variant="pill" size="sm" value={view} onChange={setView} aria-label="Chế độ lịch" items={[{ value: 'month', label: 'Lịch tháng' }, { value: 'year', label: 'Lịch năm' }]} />
                </div>
            </aside>

            <section className="ev-list">
                <DataTable
                    columns={columns}
                    data={filtered}
                    loading={loading}
                    pageSize={20}
                    onRowClick={canManage ? openEdit : undefined}
                    emptyTitle={hasFilter ? 'Không có sự kiện phù hợp' : 'Chưa có sự kiện'}
                    emptyDescription={hasFilter ? 'Thử đổi bộ lọc hoặc chọn ngày khác.' : 'Thêm giỗ, họp họ, lễ tết... để cả dòng họ cùng theo dõi.'}
                    emptyAction={hasFilter
                        ? <Button size="sm" variant="outline" onClick={clearFilters}>Xóa bộ lọc</Button>
                        : canManage && <Button size="sm" icon={<Icon name="plus" />} onClick={openCreate}>Thêm sự kiện</Button>}
                    toolbar={<div className="ev-list-toolbar">
                        <div className="ev-search-field">
                            <TextField size="sm" icon={<Icon name="search" />} placeholder="Tên sự kiện, địa điểm, thành viên..." value={filters.search} onChange={e => setFilter('search', e.target.value)} aria-label="Tìm sự kiện" />
                        </div>
                        <div className="ev-filter-field"><Select size="sm" clearable placeholder="Loại lịch" options={calendarOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={filters.calendar} onChange={value => setFilter('calendar', value)} /></div>
                        <div className="ev-filter-field"><Select size="sm" clearable placeholder="Kiểu lặp lại" options={repeatOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={filters.repeat} onChange={value => setFilter('repeat', value)} /></div>
                        <div className="ev-filter-field"><Select size="sm" clearable placeholder="Trạng thái" options={statusOptions.map(option => ({ value: option.dataValue, label: option.name }))} value={filters.status} onChange={value => setFilter('status', value)} /></div>
                        <Button size="sm" variant="outline" color="neutral" iconOnly icon={<Icon name="refresh" />} title="Làm mới" onClick={() => { setLoading(true); load(); }} />
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', width: '100%' }}>
                            {canManage && <Button size="sm" icon={<Icon name="plus" />} onClick={openCreate}>Thêm sự kiện{selectedDay ? ` ngày ${formatDay(selectedDay)}` : ''}</Button>}
                            <Button size="sm" variant="outline" color="neutral" icon={<Icon name="download" />} disabled={!filtered.length} onClick={exportExcel}>Xuất Excel</Button>
                            {selectedDay && <Badge color="primary" shape="rounded" icon={<Icon name="calendar" />} onRemove={() => setSelectedDay(null)} removeLabel="Bỏ lọc theo ngày">Ngày {formatDay(selectedDay)}</Badge>}
                            {hasFilter && <Button size="sm" variant="text" color="neutral" onClick={clearFilters}>Xóa lọc</Button>}
                            <span className="ev-count">{filtered.length} sự kiện</span>
                        </div>
                    </div>}
                />
            </section>
        </div>
    </main>
        {open && <EventModal event={editing} initialDate={initialDate} members={members} eventTypes={eventTypes} repeatOptions={repeatOptions} calendarOptions={calendarOptions} saving={saving} error={formError} onClose={() => setOpen(false)} onSave={save} />}
        <EventAlbumModal album={album && { id: album.id, title: album.title, images: album.images || [] }} canManage={hasPermission('gallery.manage')} onClose={() => setAlbum(null)} onChanged={refreshAlbum} />
    </div>;
}
