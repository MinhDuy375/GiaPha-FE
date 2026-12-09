import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Alert, Badge, BottomSheet, Button, DataTable, DatePicker, DateTimePicker, EmptyState, Icon,
  ModalShell, MonthPicker, Pagination, Select, Spinner, TextField, ThemePicker, TimePicker, YearPicker,
  useFeedback,
} from '../../components/ui';
import '../../styles/uiKit.css';

// Trang trình bày toàn bộ component + option để kiểm tra giao diện. Dùng ở /guide và /ui-kit.

const BUTTON_VARIANTS = ['solid', 'soft', 'outline', 'text'];
const BUTTON_COLORS = ['primary', 'secondary', 'neutral', 'success', 'warning', 'danger'];
const BADGE_COLORS = ['primary', 'secondary', 'accent', 'gold', 'success', 'warning', 'error', 'info', 'neutral'];
const FEEDBACK_VARIANTS = ['info', 'success', 'warning', 'error'];

const BRANCHES = [
  { value: 1, label: 'Chi trưởng', description: 'Hậu duệ cụ Nguyễn Văn Phúc', group: 'Ngành Giáp' },
  { value: 2, label: 'Chi thứ', description: 'Hậu duệ cụ Nguyễn Văn Lộc', group: 'Ngành Giáp' },
  { value: 3, label: 'Chi út', group: 'Ngành Giáp' },
  { value: 4, label: 'Nhánh Hà Đông', group: 'Ngành Ất' },
  { value: 5, label: 'Nhánh Đông Anh', group: 'Ngành Ất' },
  { value: 6, label: 'Nhánh Đức Giang (đã sáp nhập)', group: 'Ngành Ất', disabled: true },
];

const ROLES = [
  { value: 'admin', label: 'Trưởng họ', icon: <Icon name="shield" size={16} /> },
  { value: 'editor', label: 'Thư ký gia phả', icon: <Icon name="edit" size={16} /> },
  { value: 'viewer', label: 'Thành viên', icon: <Icon name="user" size={16} /> },
];

const GENERATIONS = Array.from({ length: 15 }, (_, i) => ({ value: i + 1, label: `Đời thứ ${i + 1}` }));

const PEOPLE = [
  'Nguyễn Văn Phúc', 'Nguyễn Thị Hòa', 'Nguyễn Văn Đức', 'Nguyễn Minh Anh', 'Nguyễn Quốc Bảo',
  'Nguyễn Thu Trang', 'Nguyễn Văn Khải', 'Nguyễn Thị Lan', 'Nguyễn Đình Hùng', 'Nguyễn Ngọc Ánh',
  'Nguyễn Văn Tùng', 'Nguyễn Thị Mai', 'Nguyễn Hữu Nghĩa', 'Nguyễn Thanh Tâm', 'Nguyễn Văn Lộc',
];

const STATUS_BADGE = {
  living: { color: 'success', label: 'Còn sống' },
  deceased: { color: 'neutral', label: 'Đã mất' },
  pending: { color: 'warning', label: 'Chờ duyệt' },
};

const MEMBERS = Array.from({ length: 32 }, (_, i) => ({
  id: i + 1,
  name: PEOPLE[i % PEOPLE.length] + (i >= PEOPLE.length ? ` (${Math.floor(i / PEOPLE.length) + 1})` : ''),
  generation: (i % 7) + 1,
  branch: BRANCHES[i % 5].label,
  born: 1890 + i * 4,
  status: ['living', 'deceased', 'pending'][i % 3],
  phone: i % 4 === 0 ? null : `09${String(12345678 + i * 9137).slice(0, 8)}`,
}));

const TOC = [
  ['theme', 'Bảng màu'],
  ['button', 'Button'],
  ['badge', 'Badge'],
  ['textfield', 'TextField'],
  ['select', 'Select'],
  ['pickers', 'Chọn ngày giờ'],
  ['alert', 'Alert'],
  ['toast', 'Toast'],
  ['dialog', 'Xác nhận / Thông báo'],
  ['modal', 'ModalShell'],
  ['sheet', 'BottomSheet'],
  ['table', 'DataTable'],
  ['misc', 'Spinner / Empty'],
];

function Section({ id, title, description, props, children }) {
  return (
    <section id={`ui-${id}`} className="uikit-section">
      <header className="uikit-section__head">
        <h2>{title}</h2>
        {description && <p>{description}</p>}
        {props && <p className="uikit-props"><b>Props:</b> {props}</p>}
      </header>
      {children}
    </section>
  );
}

function Row({ label, children }) {
  return (
    <div className="uikit-row">
      {label && <span className="uikit-label">{label}</span>}
      {children}
    </div>
  );
}

const Value = ({ value }) => <code className="uikit-value">{JSON.stringify(value)}</code>;

// ---------------------------------------------------------------- Sections
function ButtonSection() {
  const [loading, setLoading] = useState(false);
  return (
    <Section
      id="button"
      title="Button"
      description="Nút bấm chuẩn: có nền / nền nhạt / viền / chỉ chữ + icon."
      props="variant (solid | soft | outline | text) · color (primary | secondary | neutral | success | warning | danger) · size (sm | md | lg) · icon · iconRight · iconOnly + title · loading · disabled · fullWidth · as (vd Link) · type"
    >
      {BUTTON_VARIANTS.map(variant => (
        <Row key={variant} label={variant}>
          {BUTTON_COLORS.map(color => (
            <Button key={color} variant={variant} color={color}>{color}</Button>
          ))}
        </Row>
      ))}
      {BUTTON_VARIANTS.map(variant => (
        <Row key={`icon-${variant}`} label={`${variant} + icon`}>
          <Button variant={variant} icon={<Icon name="plus" />}>Thêm thành viên</Button>
          <Button variant={variant} color="success" icon={<Icon name="check" />}>Duyệt</Button>
          <Button variant={variant} color="danger" icon={<Icon name="trash" />}>Xóa</Button>
          <Button variant={variant} color="neutral" iconRight={<Icon name="download" />}>Xuất Excel</Button>
          <Button variant={variant} icon={<Icon name="upload" />} iconRight={<Icon name="chevronDown" />}>Nhập dữ liệu</Button>
        </Row>
      ))}
      <Row label="iconOnly">
        {BUTTON_VARIANTS.map(variant => (
          <Button key={variant} variant={variant} iconOnly icon={<Icon name="edit" />} title={`Sửa (${variant})`} />
        ))}
        {['sm', 'md', 'lg'].map(size => (
          <Button key={size} size={size} variant="soft" color="danger" iconOnly icon={<Icon name="trash" />} title={`Xóa (${size})`} />
        ))}
      </Row>
      <Row label="size">
        <Button size="sm" icon={<Icon name="plus" />}>Nhỏ (sm)</Button>
        <Button size="md" icon={<Icon name="plus" />}>Vừa (md)</Button>
        <Button size="lg" icon={<Icon name="plus" />}>Lớn (lg)</Button>
        <Button size="sm" variant="outline">sm outline</Button>
        <Button size="lg" variant="outline">lg outline</Button>
      </Row>
      <Row label="trạng thái">
        <Button loading>Đang lưu</Button>
        <Button variant="outline" loading>Đang tải</Button>
        <Button variant="soft" color="success" loading={loading} onClick={() => { setLoading(true); setTimeout(() => setLoading(false), 1500); }}>
          Bấm để thử loading
        </Button>
        <Button disabled>Vô hiệu</Button>
        <Button variant="outline" disabled>Vô hiệu</Button>
        <Button variant="text" disabled>Vô hiệu</Button>
      </Row>
      <Row label="as Link">
        <Button as={Link} to="/profile" variant="outline" icon={<Icon name="user" />}>Đi tới Hồ sơ (thẻ &lt;a&gt;)</Button>
        <Button as="a" href="#ui-table" variant="text" iconRight={<Icon name="chevronRight" />}>Nhảy tới bảng</Button>
      </Row>
      <div className="uikit-narrow">
        <Button fullWidth icon={<Icon name="check" />}>fullWidth</Button>
        <Button fullWidth variant="outline" color="neutral">fullWidth outline</Button>
      </div>
    </Section>
  );
}

function BadgeSection() {
  const { toast } = useFeedback();
  const [chips, setChips] = useState(['Chi trưởng', 'Đời 5', 'Nam', 'Còn sống']);
  return (
    <Section
      id="badge"
      title="Badge"
      description="Nhãn trạng thái dạng pill hoặc vuông bo nhẹ, có viền, chữ màu, kèm icon."
      props="color (primary | secondary | accent | success | warning | error | info | neutral) · variant (soft | outline | solid) · shape (pill | rounded) · size (sm | md) · icon · dot · onRemove (thành chip)"
    >
      {['soft', 'outline', 'solid'].map(variant => ['pill', 'rounded'].map(shape => (
        <Row key={`${variant}-${shape}`} label={`${variant} · ${shape}`}>
          {BADGE_COLORS.map(color => <Badge key={color} variant={variant} shape={shape} color={color}>{color}</Badge>)}
        </Row>
      )))}
      <Row label="icon">
        <Badge color="gold" icon={<Icon name="shield" />}>Trưởng họ</Badge>
        <Badge color="accent" shape="rounded" icon={<Icon name="flag" />}>Ngành Giáp</Badge>
        <Badge color="warning" variant="outline" icon={<Icon name="clock" />}>Chờ duyệt</Badge>
        <Badge color="error" variant="solid" icon={<Icon name="error" />}>Từ chối</Badge>
        <Badge color="info" shape="rounded" icon={<Icon name="calendar" />}>Âm lịch</Badge>
        <Badge color="success" variant="outline" shape="rounded" icon={<Icon name="check" />}>Đã xác minh</Badge>
      </Row>
      <Row label="dot">
        <Badge color="success" dot>Còn sống</Badge>
        <Badge color="neutral" dot>Đã mất</Badge>
        <Badge color="warning" dot variant="outline">Chờ duyệt</Badge>
        <Badge color="error" dot variant="solid">Khóa</Badge>
      </Row>
      <Row label="size">
        <Badge size="sm" color="primary">sm pill</Badge>
        <Badge size="md" color="primary">md pill</Badge>
        <Badge size="sm" color="secondary" shape="rounded" icon={<Icon name="user" />}>sm rounded</Badge>
        <Badge size="md" color="secondary" shape="rounded" icon={<Icon name="user" />}>md rounded</Badge>
      </Row>
      <Row label="chip">
        {chips.map(chip => (
          <Badge key={chip} color="primary" shape="rounded" onRemove={() => { setChips(c => c.filter(x => x !== chip)); toast.info(`Đã bỏ "${chip}".`); }}>{chip}</Badge>
        ))}
        {chips.length === 0 && <Button size="sm" variant="text" onClick={() => setChips(['Chi trưởng', 'Đời 5', 'Nam', 'Còn sống'])}>Khôi phục chip</Button>}
        <Badge color="neutral" variant="outline" onRemove={() => toast.info('Bỏ bộ lọc')}>chip outline</Badge>
      </Row>
      <Row label="trong text">
        <span className="uikit-text">Nguyễn Văn Đức <Badge size="sm" color="accent">Đời 3</Badge> là trưởng <Badge size="sm" color="primary" shape="rounded">Chi thứ</Badge></span>
      </Row>
    </Section>
  );
}

function TextFieldSection() {
  const [name, setName] = useState('');
  return (
    <Section
      id="textfield"
      title="TextField"
      description="Ô nhập văn bản chuẩn (giữ API input gốc: onChange nhận event)."
      props="label · required · helperText · error · icon · suffix · multiline · size (sm | md | lg) · disabled · mọi prop của <input>/<textarea>"
    >
      <div className="uikit-grid">
        <TextField label="Cơ bản" placeholder="Họ và tên" value={name} onChange={e => setName(e.target.value)} helperText={`Đã nhập ${name.length} ký tự`} />
        <TextField label="Bắt buộc + icon" required icon={<Icon name="user" />} placeholder="Nguyễn Văn ..." />
        <TextField label="Có suffix" placeholder="0" type="number" suffix="tuổi" />
        <TextField label="Icon + suffix" icon={<Icon name="search" />} placeholder="Tìm thành viên" suffix={<Badge size="sm" color="neutral">⌘K</Badge>} />
        <TextField label="Có lỗi" defaultValue="abc@" error="Email không hợp lệ." icon={<Icon name="info" />} />
        <TextField label="Vô hiệu" defaultValue="Không sửa được" disabled />
        <TextField label="Size sm" size="sm" placeholder="sm" />
        <TextField label="Size lg" size="lg" placeholder="lg" />
        <TextField label="Mật khẩu" type="password" defaultValue="matkhau123" />
      </div>
      <TextField label="Multiline (textarea)" multiline placeholder="Tiểu sử, công trạng..." helperText="Kéo góc dưới để đổi chiều cao" />
    </Section>
  );
}

function SelectSection() {
  const [branch, setBranch] = useState('');
  const [role, setRole] = useState('viewer');
  const [generations, setGenerations] = useState([3, 4, 5, 6, 7]);
  const [multiPlain, setMultiPlain] = useState([1, 2, 4]);
  const [sizeSm, setSizeSm] = useState('');
  const [sizeLg, setSizeLg] = useState('');
  const [custom, setCustom] = useState('');
  const [named, setNamed] = useState([]);
  const [remoteValue, setRemoteValue] = useState('');
  const [remoteOptions, setRemoteOptions] = useState([]);
  const [remoteLoading, setRemoteLoading] = useState(false);
  const timer = useRef(null);

  const remoteSearch = (text) => {
    clearTimeout(timer.current);
    setRemoteLoading(true);
    timer.current = setTimeout(() => {
      const needle = text.toLowerCase();
      setRemoteOptions(PEOPLE.filter(p => p.toLowerCase().includes(needle)).map(p => ({ value: p, label: p, description: 'Kết quả từ "máy chủ"' })));
      setRemoteLoading(false);
    }, 600);
  };

  const remoteAll = useMemo(() => {
    const known = remoteOptions.some(o => o.value === remoteValue);
    return remoteValue && !known ? [{ value: remoteValue, label: remoteValue }, ...remoteOptions] : remoteOptions;
  }, [remoteOptions, remoteValue]);

  return (
    <Section
      id="select"
      title="Select"
      description="Gõ “duc”, “dong” để thử tìm không dấu. Mũi tên ↑↓, Enter, Esc, Backspace (xóa chip cuối khi ô tìm trống). Trên điện thoại mở dạng bottom sheet."
      props="options [{ value, label, description, icon, disabled, group }] · value · onChange(value, option) · multiple · chips · maxChips · searchable · searchPlaceholder · clearable · placeholder · emptyText · loading · onSearchChange (tìm từ server) · filterOption · renderOption · size · disabled · required · error · helperText · name · mobileSheet"
    >
      <div className="uikit-grid">
        <div>
          <Select label="Cơ bản + tìm kiếm + nhóm + xóa" options={BRANCHES} value={branch} onChange={setBranch} searchable clearable placeholder="Chọn chi" helperText="Có option bị vô hiệu (Đức Giang)" />
          <Value value={branch} />
        </div>
        <div>
          <Select label="Có icon, bắt buộc" options={ROLES} value={role} onChange={setRole} required />
          <Value value={role} />
        </div>
        <div>
          <Select label="Chọn nhiều + chip (maxChips=3)" options={GENERATIONS} value={generations} onChange={setGenerations} multiple searchable clearable maxChips={3} />
          <Value value={generations} />
        </div>
        <div>
          <Select label="Chọn nhiều, chips=false" options={BRANCHES} value={multiPlain} onChange={setMultiPlain} multiple chips={false} clearable />
          <Value value={multiPlain} />
        </div>
        <div>
          <Select label="Tìm từ máy chủ (onSearchChange + loading)" options={remoteAll} value={remoteValue} onChange={setRemoteValue} searchable clearable loading={remoteLoading} onSearchChange={remoteSearch} placeholder="Gõ tên để tìm" emptyText="Gõ để tìm thành viên" />
          <Value value={remoteValue} />
        </div>
        <div>
          <Select
            label="renderOption tùy biến"
            options={MEMBERS.slice(0, 6).map(m => ({ value: m.id, label: m.name, status: m.status, generation: m.generation }))}
            value={custom}
            onChange={setCustom}
            searchable
            renderOption={(option) => (
              <span className="uikit-custom-option">
                <span className="uikit-avatar">{option.label.split(' ').pop()[0]}</span>
                <span className="uikit-custom-option__text">{option.label}<small>Đời {option.generation}</small></span>
                <Badge size="sm" color={STATUS_BADGE[option.status].color} dot>{STATUS_BADGE[option.status].label}</Badge>
              </span>
            )}
          />
          <Value value={custom} />
        </div>
        <div>
          <Select label="Có name (form) — multiple" name="branches" options={BRANCHES} value={named} onChange={setNamed} multiple />
          <Value value={named} />
        </div>
        <Select label="Size sm" size="sm" options={ROLES} value={sizeSm} onChange={setSizeSm} />
        <Select label="Size lg" size="lg" options={ROLES} value={sizeLg} onChange={setSizeLg} clearable />
        <Select label="Có lỗi" options={ROLES} value="" onChange={() => {}} error="Vui lòng chọn vai trò." />
        <Select label="Vô hiệu" options={ROLES} value="admin" onChange={() => {}} disabled />
        <Select label="Vô hiệu, nhiều chip" options={GENERATIONS} value={[1, 2]} onChange={() => {}} multiple disabled />
        <Select label="Đang tải" options={[]} value="" onChange={() => {}} loading placeholder="Đang tải danh sách..." />
        <Select label="Danh sách rỗng" options={[]} value="" onChange={() => {}} emptyText="Chưa có chi nào" />
        <Select label="mobileSheet=false" options={GENERATIONS} value="" onChange={() => {}} mobileSheet={false} helperText="Trên mobile vẫn mở dạng popover" />
      </div>
    </Section>
  );
}

function PickerSection() {
  const [date, setDate] = useState('2026-12-01');
  const [birth, setBirth] = useState('');
  const [ranged, setRanged] = useState('');
  const [noLunar, setNoLunar] = useState('1990-05-20');
  const [month, setMonth] = useState('');
  const [monthRange, setMonthRange] = useState('2026-06');
  const [year, setYear] = useState('1890');
  const [yearRange, setYearRange] = useState('');
  const [time, setTime] = useState('08:30');
  const [time1, setTime1] = useState('');
  const [dateTime, setDateTime] = useState('');
  const [dateTimeRange, setDateTimeRange] = useState('2026-12-10T19:00');

  return (
    <Section
      id="pickers"
      title="Chọn ngày giờ"
      description="Gõ tay (5/3/1945, 03-1945, 8h30, 5/3/1945 8:30) rồi Enter/Tab, hoặc bấm biểu tượng (Alt+↓). Ô lịch hiện ngày âm; ngày mùng 1 âm tô màu. Bấm tên tháng / năm trên lịch để nhảy nhanh; ô 'Nhập năm' để tới năm xa."
      props="value / onChange(string) theo định dạng input gốc (YYYY-MM-DD · YYYY-MM · YYYY · HH:mm · YYYY-MM-DDTHH:mm) · min · max · showLunar · clearable · minuteStep · label · required · helperText · error · placeholder · size · disabled · name · mobileSheet"
    >
      <h3 className="uikit-subtitle">DatePicker</h3>
      <div className="uikit-grid">
        <div><DatePicker label="Có giá trị (hiện âm lịch)" value={date} onChange={setDate} /><Value value={date} /></div>
        <div><DatePicker label="Trống, bắt buộc" value={birth} onChange={setBirth} required /><Value value={birth} /></div>
        <div><DatePicker label="min/max: tháng 12/2026" value={ranged} onChange={setRanged} min="2026-12-01" max="2026-12-31" helperText="Ngoài khoảng bị mờ, gõ sai sẽ báo lỗi" /><Value value={ranged} /></div>
        <div><DatePicker label="showLunar=false, clearable=false" value={noLunar} onChange={setNoLunar} showLunar={false} clearable={false} /><Value value={noLunar} /></div>
        <DatePicker label="Có lỗi" value="" onChange={() => {}} error="Vui lòng nhập ngày mất." />
        <DatePicker label="Vô hiệu" value="2000-01-01" onChange={() => {}} disabled />
        <DatePicker label="Size sm" size="sm" value="" onChange={() => {}} />
        <DatePicker label="Size lg" size="lg" value="" onChange={() => {}} placeholder="Chọn ngày giỗ" />
      </div>

      <h3 className="uikit-subtitle">MonthPicker · YearPicker</h3>
      <div className="uikit-grid">
        <div><MonthPicker label="Tháng" value={month} onChange={setMonth} /><Value value={month} /></div>
        <div><MonthPicker label="Tháng (min 01/2026, max 12/2027)" value={monthRange} onChange={setMonthRange} min="2026-01" max="2027-12" /><Value value={monthRange} /></div>
        <div><YearPicker label="Năm sinh cụ tổ" value={year} onChange={setYear} helperText="Thử nhập năm 1700 trong ô 'Nhập năm'" /><Value value={year} /></div>
        <div><YearPicker label="Năm (1900 – 2026)" value={yearRange} onChange={setYearRange} min="1900" max="2026" /><Value value={yearRange} /></div>
      </div>

      <h3 className="uikit-subtitle">TimePicker · DateTimePicker</h3>
      <div className="uikit-grid">
        <div><TimePicker label="Giờ (minuteStep=15)" value={time} onChange={setTime} minuteStep={15} /><Value value={time} /></div>
        <div><TimePicker label="Giờ (minuteStep=1)" value={time1} onChange={setTime1} minuteStep={1} /><Value value={time1} /></div>
        <div><DateTimePicker label="Ngày giờ sự kiện" value={dateTime} onChange={setDateTime} helperText="Chọn ngày + giờ rồi bấm Xong" /><Value value={dateTime} /></div>
        <div><DateTimePicker label="Ngày giờ (min hôm nay)" value={dateTimeRange} onChange={setDateTimeRange} min="2026-12-01T00:00" minuteStep={30} /><Value value={dateTimeRange} /></div>
        <TimePicker label="Giờ vô hiệu" value="19:00" onChange={() => {}} disabled />
        <DateTimePicker label="Ngày giờ có lỗi" value="" onChange={() => {}} error="Thời gian bắt đầu là bắt buộc." />
      </div>
    </Section>
  );
}

function AlertSection() {
  const [closed, setClosed] = useState([]);
  return (
    <Section
      id="alert"
      title="Alert"
      description="Thông báo nằm trong trang."
      props="variant (info | success | warning | error) · appearance (soft | outline | accent) · title · children · action · onClose · icon (node hoặc false) · compact"
    >
      {['soft', 'outline', 'accent'].map(appearance => (
        <div key={appearance} className="uikit-stack">
          <span className="uikit-label">{appearance}</span>
          {FEEDBACK_VARIANTS.map(variant => (
            <Alert key={variant} variant={variant} appearance={appearance} title={`Tiêu đề ${variant}`}>
              Nội dung thông báo dạng {variant}, kiểu {appearance}.
            </Alert>
          ))}
        </div>
      ))}
      <div className="uikit-stack">
        <span className="uikit-label">tùy chọn</span>
        {!closed.includes('a') && (
          <Alert variant="info" title="Có nút đóng (onClose)" onClose={() => setClosed(c => [...c, 'a'])}>
            Bấm × để ẩn thông báo này.
          </Alert>
        )}
        <Alert variant="warning" appearance="accent" title="Có hành động (action)" action={<><Button size="sm" variant="soft" color="warning">Bổ sung ngay</Button><Button size="sm" variant="text" color="neutral">Để sau</Button></>}>
          12 thành viên chưa có năm sinh.
        </Alert>
        <Alert variant="success">Chỉ có nội dung, không tiêu đề.</Alert>
        <Alert variant="error" title="Chỉ có tiêu đề" />
        <Alert variant="info" icon={false} title="Không icon (icon=false)">Dùng khi khoảng trống hẹp.</Alert>
        <Alert variant="success" icon={<Icon name="star" />} title="Icon tùy chỉnh">Truyền node vào prop icon.</Alert>
        <Alert variant="error" appearance="outline" compact>Compact: không tải được danh sách sự kiện.</Alert>
        <Alert variant="warning" compact onClose={() => {}}>Compact + nút đóng.</Alert>
        {closed.length > 0 && <Button size="sm" variant="text" onClick={() => setClosed([])}>Hiện lại alert đã đóng</Button>}
      </div>
    </Section>
  );
}

function ToastSection() {
  const { toast } = useFeedback();
  const [lastId, setLastId] = useState(null);
  return (
    <Section
      id="toast"
      title="Toast"
      description="Thông báo nổi góc phải (desktop) / đáy màn hình (mobile). Tối đa 4 cái cùng lúc."
      props="toast.success | error | warning | info(message, { title, duration, action: { label, onClick } }) · toast.show({ type, ... }) trả về id · toast.dismiss(id) · duration=0 để không tự tắt"
    >
      <Row label="loại">
        <Button variant="soft" color="success" onClick={() => toast.success('Đã lưu thành viên.')}>success</Button>
        <Button variant="soft" color="danger" onClick={() => toast.error('Không kết nối được máy chủ.')}>error</Button>
        <Button variant="soft" color="warning" onClick={() => toast.warning('Sắp hết phiên đăng nhập.')}>warning</Button>
        <Button variant="soft" color="secondary" onClick={() => toast.info('Có 3 ngày giỗ trong tuần này.')}>info</Button>
      </Row>
      <Row label="tùy chọn">
        <Button variant="outline" onClick={() => toast.error('Kiểm tra lại kết nối mạng.', { title: 'Lỗi mạng' })}>Có tiêu đề</Button>
        <Button variant="outline" onClick={() => toast.info('Đã xóa 3 sự kiện.', { action: { label: 'Hoàn tác', onClick: () => toast.success('Đã khôi phục.') } })}>Có nút hành động</Button>
        <Button variant="outline" onClick={() => toast.success('Biến mất sau 1 giây.', { duration: 1000 })}>duration 1s</Button>
        <Button variant="outline" onClick={() => setLastId(toast.warning('Toast này không tự tắt.', { title: 'Cố định', duration: 0 }))}>Không tự tắt</Button>
        <Button variant="outline" color="neutral" disabled={!lastId} onClick={() => { toast.dismiss(lastId); setLastId(null); }}>dismiss(id)</Button>
        <Button
          variant="outline"
          color="neutral"
          onClick={() => FEEDBACK_VARIANTS.forEach((type, i) => setTimeout(() => toast.show({ type, title: `Toast ${i + 1}`, message: `Loại ${type}` }), i * 150))}
        >
          Bắn 4 toast liên tiếp
        </Button>
        <Button variant="outline" color="neutral" onClick={() => toast.info('Nguyễn Văn Phúc (1890–1962), con trưởng cụ Nguyễn Văn Lộc, có công dựng lại nhà thờ họ năm 1935 sau trận lụt lớn và chép lại cuốn gia phả bằng chữ Hán Nôm.', { title: 'Nội dung dài' })}>Nội dung dài</Button>
      </Row>
    </Section>
  );
}

function DialogSection() {
  const { toast, confirm, alert } = useFeedback();
  const [result, setResult] = useState(null);
  const ask = async (options) => {
    const ok = await confirm(options);
    setResult(ok);
    toast.info(ok ? 'Kết quả: true (đồng ý)' : 'Kết quả: false (hủy)');
  };
  return (
    <Section
      id="dialog"
      title="Hộp xác nhận / Thông báo"
      description="await confirm(...) trả về true/false. await alert(...) chỉ có 1 nút. Esc = hủy. Gọi nhiều hộp liên tiếp sẽ xếp hàng."
      props="confirm({ title, message, variant (question | info | success | warning | danger), confirmText, cancelText, icon, onConfirm (async: giữ hộp mở + loading, lỗi thì toast và giữ hộp) }) · alert({ title, message, variant (info | success | warning | error), confirmText })"
    >
      <Row label="confirm">
        <Button variant="outline" onClick={() => ask({ title: 'Lưu thay đổi?', message: 'Thông tin thành viên sẽ được cập nhật.' })}>question (mặc định)</Button>
        <Button variant="outline" color="secondary" onClick={() => ask({ variant: 'info', title: 'Chuyển dòng họ?', message: 'Bạn sẽ rời màn hình hiện tại.', confirmText: 'Chuyển' })}>info</Button>
        <Button variant="outline" color="success" onClick={() => ask({ variant: 'success', title: 'Duyệt yêu cầu?', message: 'Nguyễn Văn Đức sẽ trở thành thành viên.', confirmText: 'Duyệt' })}>success</Button>
        <Button variant="outline" color="warning" onClick={() => ask({ variant: 'warning', title: 'Rời trang?', message: 'Có thay đổi chưa lưu.', confirmText: 'Vẫn rời', cancelText: 'Ở lại' })}>warning</Button>
        <Button variant="outline" color="danger" onClick={() => ask({ variant: 'danger', title: 'Xóa thành viên?', message: <>Xóa <b>Nguyễn Văn Đức</b> khỏi gia phả. <br />Thao tác này không thể hoàn tác.</>, confirmText: 'Xóa' })}>danger</Button>
        <Button variant="outline" onClick={() => ask({ title: 'Icon tùy chỉnh', message: 'Truyền node vào icon.', icon: <Icon name="palette" size={26} /> })}>icon tùy chỉnh</Button>
      </Row>
      <Row label="async">
        <Button variant="soft" color="danger" onClick={() => ask({ variant: 'danger', title: 'Xóa sự kiện?', message: 'onConfirm chạy 1.5 giây, nút hiện loading.', confirmText: 'Xóa', onConfirm: () => new Promise(r => setTimeout(r, 1500)) })}>onConfirm thành công</Button>
        <Button variant="soft" color="warning" onClick={() => ask({ variant: 'warning', title: 'Đồng bộ dữ liệu?', message: 'onConfirm sẽ lỗi: hộp vẫn mở và hiện toast lỗi.', onConfirm: () => new Promise((_, reject) => setTimeout(() => reject(new Error('Máy chủ từ chối yêu cầu.')), 1000)) })}>onConfirm lỗi</Button>
        <Button variant="soft" color="neutral" onClick={() => { ask({ title: 'Hộp 1/2', message: 'Đóng hộp này để thấy hộp 2.' }); ask({ title: 'Hộp 2/2', message: 'Hộp đã xếp hàng.', variant: 'info' }); }}>Xếp hàng 2 hộp</Button>
      </Row>
      <Row label="alert">
        <Button variant="outline" color="secondary" onClick={() => alert({ title: 'Thông tin', message: 'Ngày giỗ được tính theo âm lịch.' })}>info</Button>
        <Button variant="outline" color="success" onClick={() => alert({ variant: 'success', title: 'Nhập dữ liệu hoàn tất', message: 'Đã thêm 124 thành viên từ tệp Excel.' })}>success</Button>
        <Button variant="outline" color="warning" onClick={() => alert({ variant: 'warning', title: 'Trùng thông tin', message: 'Có 2 thành viên trùng họ tên và năm sinh.' })}>warning</Button>
        <Button variant="outline" color="danger" onClick={() => alert({ variant: 'error', title: 'Không thể xóa', message: 'Thành viên đang có con trong cây gia phả.', confirmText: 'Đóng' })}>error</Button>
      </Row>
      <p className="uikit-note">Kết quả confirm gần nhất: <Value value={result} /></p>
    </Section>
  );
}

function ModalSection() {
  const { toast } = useFeedback();
  const [open, setOpen] = useState(null);
  const [saving, setSaving] = useState(false);
  const [branch, setBranch] = useState('');
  const [date, setDate] = useState('');
  const close = () => setOpen(null);
  const fakeSave = () => {
    setSaving(true);
    setTimeout(() => { setSaving(false); close(); toast.success('Đã lưu (modal bị khóa khi đang lưu).'); }, 1500);
  };
  const footer = (
    <>
      <Button variant="outline" color="neutral" onClick={close} disabled={saving}>Hủy</Button>
      <Button onClick={fakeSave} loading={saving}>Lưu</Button>
    </>
  );
  const longText = Array.from({ length: 14 }, (_, i) => (
    <p key={i} className="uikit-paragraph">Đoạn {i + 1}. Theo gia phả chép lại năm Bảo Đại thứ 10, cụ tổ họ Nguyễn từ Thanh Hóa ra lập nghiệp ở làng ven sông Hồng, khai khẩn đất bãi và dựng từ đường. Thân thân mộc mạc, con cháu đời đời ghi nhớ.</p>
  ));

  return (
    <Section
      id="modal"
      title="ModalShell"
      description="Khung popup dùng chung: đầu/chân cố định, thân cuộn. Esc / click nền để đóng, focus giữ trong modal. Modal có thể lồng: Select/DatePicker trong modal vẫn hiện đúng."
      props="open · onClose · title · subtitle · icon · footer · size (sm | md | lg | xl | full) · busy · closeOnBackdrop · closeOnEsc · showClose · mobileSheet · as='form' + onSubmit · className · bodyClassName"
    >
      <Row label="size">
        {['sm', 'md', 'lg', 'xl', 'full'].map(size => (
          <Button key={size} variant="outline" onClick={() => setOpen(`size-${size}`)}>{size}</Button>
        ))}
      </Row>
      <Row label="tùy chọn">
        <Button icon={<Icon name="plus" />} onClick={() => setOpen('form')}>Form thêm thành viên (busy khi lưu)</Button>
        <Button variant="outline" onClick={() => setOpen('long')}>Nội dung dài (cuộn)</Button>
        <Button variant="outline" onClick={() => setOpen('locked')}>Không đóng bằng nền/Esc</Button>
        <Button variant="outline" onClick={() => setOpen('bare')}>Không tiêu đề, không nút ×</Button>
        <Button variant="outline" onClick={() => setOpen('sheet')}>mobileSheet (thu nhỏ cửa sổ để thấy)</Button>
        <Button variant="outline" onClick={() => setOpen('asform')}>as=&quot;form&quot; (Enter để gửi)</Button>
        <Button variant="outline" onClick={() => setOpen('nested')}>Modal lồng confirm</Button>
      </Row>

      {['sm', 'md', 'lg', 'xl', 'full'].map(size => (
        <ModalShell
          key={size}
          open={open === `size-${size}`}
          onClose={close}
          size={size}
          title={`Modal size ${size}`}
          subtitle={{ sm: '420px', md: '560px', lg: '760px', xl: '1040px', full: 'Toàn màn hình' }[size]}
          footer={<Button onClick={close}>Đóng</Button>}
        >
          <p className="uikit-paragraph">Nội dung modal kích thước {size}.</p>
        </ModalShell>
      ))}

      <ModalShell
        open={open === 'form'}
        onClose={close}
        title="Thêm thành viên"
        subtitle="Đời thứ 5 · Chi trưởng"
        icon={<Icon name="user" />}
        busy={saving}
        mobileSheet
        footer={footer}
      >
        <div className="uikit-form">
          <TextField label="Họ và tên" required placeholder="Nguyễn Văn ..." data-autofocus />
          <Select label="Chi / nhánh" options={BRANCHES} value={branch} onChange={setBranch} searchable />
          <DatePicker label="Ngày sinh" value={date} onChange={setDate} />
          <TextField label="Ghi chú" multiline placeholder="Tiểu sử, công trạng..." />
        </div>
      </ModalShell>

      <ModalShell open={open === 'long'} onClose={close} title="Lịch sử dòng họ" icon={<Icon name="book" />} size="lg" footer={<Button onClick={close}>Đã đọc</Button>}>
        {longText}
      </ModalShell>

      <ModalShell
        open={open === 'locked'}
        onClose={close}
        title="Bắt buộc chọn"
        closeOnBackdrop={false}
        closeOnEsc={false}
        size="sm"
        footer={<Button onClick={close}>Tôi đã hiểu</Button>}
      >
        <p className="uikit-paragraph">Click nền hoặc Esc không đóng được. Chỉ đóng bằng nút × hoặc nút dưới.</p>
      </ModalShell>

      <ModalShell open={open === 'bare'} onClose={close} showClose={false} size="sm" aria-label="Modal trống">
        <EmptyState title="Modal không đầu" description="showClose=false và không có title. Bấm nền hoặc Esc để đóng." action={<Button size="sm" onClick={close}>Đóng</Button>} />
      </ModalShell>

      <ModalShell open={open === 'sheet'} onClose={close} title="mobileSheet" subtitle="Trên màn ≤ 640px thành bottom sheet" mobileSheet footer={footer}>
        <p className="uikit-paragraph">Thu nhỏ trình duyệt (hoặc mở trên điện thoại) rồi mở lại để thấy dạng bottom sheet.</p>
      </ModalShell>

      <ModalShell
        open={open === 'asform'}
        onClose={close}
        as="form"
        onSubmit={(e) => { e.preventDefault(); toast.success(`Đã gửi: ${new FormData(e.currentTarget).get('note') || '(trống)'}`); close(); }}
        title="Modal là thẻ form"
        size="sm"
        mobileSheet
        footer={<><Button variant="outline" color="neutral" onClick={close}>Hủy</Button><Button type="submit">Gửi</Button></>}
      >
        <TextField label="Ghi chú" name="note" placeholder="Gõ rồi nhấn Enter" data-autofocus />
      </ModalShell>

      <NestedModal open={open === 'nested'} onClose={close} />
    </Section>
  );
}

function NestedModal({ open, onClose }) {
  const { confirm, toast } = useFeedback();
  const [inner, setInner] = useState(false);
  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        title="Modal ngoài"
        footer={(
          <>
            <Button variant="outline" color="neutral" onClick={() => setInner(true)}>Mở modal con</Button>
            <Button color="danger" onClick={async () => { if (await confirm({ variant: 'danger', title: 'Xóa?', message: 'Confirm nằm trên modal.' })) { toast.success('Đã xóa'); onClose(); } }}>Xóa</Button>
          </>
        )}
      >
        <p className="uikit-paragraph">Esc chỉ đóng lớp trên cùng.</p>
      </ModalShell>
      <ModalShell open={inner} onClose={() => setInner(false)} title="Modal con" size="sm" footer={<Button onClick={() => setInner(false)}>Đóng</Button>}>
        <p className="uikit-paragraph">Modal lồng trong modal.</p>
      </ModalShell>
    </>
  );
}

function SheetSection() {
  const { toast } = useFeedback();
  const [open, setOpen] = useState(null);
  const close = () => setOpen(null);
  const actions = [['user', 'Xem hồ sơ'], ['edit', 'Sửa thông tin'], ['plus', 'Thêm con'], ['download', 'Xuất nhánh này'], ['trash', 'Xóa khỏi gia phả']];
  return (
    <Section
      id="sheet"
      title="BottomSheet"
      description="Bảng trượt từ đáy, ưu tiên cho mobile. Kéo thanh nắm/tiêu đề xuống để đóng."
      props="open · onClose · title · subtitle · footer · height (auto | half | full) · showHandle · showClose · dragToClose · closeOnBackdrop · closeOnEsc · busy · bodyClassName"
    >
      <Row label="height">
        <Button variant="outline" onClick={() => setOpen('auto')}>auto (menu tác vụ)</Button>
        <Button variant="outline" onClick={() => setOpen('half')}>half</Button>
        <Button variant="outline" onClick={() => setOpen('full')}>full (có footer)</Button>
      </Row>
      <Row label="tùy chọn">
        <Button variant="outline" onClick={() => setOpen('nodrag')}>dragToClose=false, không handle</Button>
        <Button variant="outline" onClick={() => setOpen('notitle')}>Không tiêu đề</Button>
        <Button variant="outline" onClick={() => setOpen('locked')}>Không đóng bằng nền/Esc</Button>
      </Row>

      <BottomSheet open={open === 'auto'} onClose={close} title="Tác vụ thành viên" subtitle="Nguyễn Văn Đức">
        <div className="uikit-sheet-actions">
          {actions.map(([icon, label]) => (
            <Button key={label} variant="text" color={icon === 'trash' ? 'danger' : 'neutral'} icon={<Icon name={icon} />} fullWidth onClick={() => { close(); toast.info(label); }}>{label}</Button>
          ))}
        </div>
      </BottomSheet>
      <BottomSheet open={open === 'half'} onClose={close} title="Bộ lọc" height="half" footer={<><Button variant="outline" color="neutral" onClick={close}>Xóa lọc</Button><Button onClick={close}>Áp dụng</Button></>}>
        <div className="uikit-form">
          <Select label="Chi" options={BRANCHES} value="" onChange={() => {}} />
          <Select label="Đời" options={GENERATIONS} value={[]} onChange={() => {}} multiple />
        </div>
      </BottomSheet>
      <BottomSheet open={open === 'full'} onClose={close} title="Danh sách đời" height="full" footer={<Button onClick={close}>Xong</Button>}>
        {GENERATIONS.map(g => <p key={g.value} className="uikit-list-item">{g.label}</p>)}
      </BottomSheet>
      <BottomSheet open={open === 'nodrag'} onClose={close} title="Không kéo được" dragToClose={false} showHandle={false}>
        <p className="uikit-paragraph">Chỉ đóng bằng nút ×, nền hoặc Esc.</p>
      </BottomSheet>
      <BottomSheet open={open === 'notitle'} onClose={close} showClose={false} aria-label="Sheet không tiêu đề">
        <EmptyState compact title="Sheet không tiêu đề" action={<Button size="sm" onClick={close}>Đóng</Button>} />
      </BottomSheet>
      <BottomSheet open={open === 'locked'} onClose={close} title="Phải chọn" closeOnBackdrop={false} closeOnEsc={false} dragToClose={false} footer={<Button onClick={close}>Xác nhận</Button>}>
        <p className="uikit-paragraph">Chỉ đóng bằng nút × hoặc Xác nhận.</p>
      </BottomSheet>
    </Section>
  );
}

function TableSection() {
  const { toast, confirm } = useFeedback();
  const [selected, setSelected] = useState([]);
  const [loading, setLoading] = useState(false);
  const [dense, setDense] = useState(false);
  const [striped, setStriped] = useState(false);
  const [sticky, setSticky] = useState(false);
  const [mobileLayout, setMobileLayout] = useState('cards');
  const [page, setPage] = useState(3);

  const columns = [
    { key: 'name', title: 'Họ tên', sortable: true, mobilePrimary: true, render: row => <strong>{row.name}</strong> },
    { key: 'generation', title: 'Đời', sortable: true, align: 'center', width: 70 },
    { key: 'branch', title: 'Chi / nhánh', sortable: true },
    { key: 'born', title: 'Năm sinh', sortable: true, align: 'center' },
    { key: 'phone', title: 'Điện thoại', hideOnMobile: true },
    { key: 'status', title: 'Trạng thái', sortable: true, sortValue: row => STATUS_BADGE[row.status].label, render: row => <Badge color={STATUS_BADGE[row.status].color} dot>{STATUS_BADGE[row.status].label}</Badge> },
    {
      key: 'actions',
      title: '',
      align: 'right',
      render: row => (
        <div className="uikit-row-actions">
          <Button size="sm" variant="text" color="neutral" iconOnly icon={<Icon name="edit" />} title={`Sửa ${row.name}`} onClick={() => toast.info(`Sửa ${row.name}`)} />
          <Button
            size="sm" variant="text" color="danger" iconOnly icon={<Icon name="trash" />} title={`Xóa ${row.name}`}
            onClick={async () => { if (await confirm({ variant: 'danger', title: 'Xóa thành viên?', message: row.name, confirmText: 'Xóa' })) toast.success(`Đã xóa ${row.name}.`); }}
          />
        </div>
      ),
    },
  ];

  const toggle = (label, value, set) => (
    <Button size="sm" variant={value ? 'solid' : 'outline'} color={value ? 'primary' : 'neutral'} onClick={() => set(!value)}>{label}</Button>
  );

  return (
    <Section
      id="table"
      title="DataTable"
      description="Bấm tiêu đề cột để sắp xếp (tăng → giảm → bỏ). Bấm dòng để mở. Trên mobile (≤ 640px) mỗi dòng thành một thẻ."
      props="columns [{ key, title, dataIndex, render, width, align, sortable, sortValue, hideOnMobile, mobilePrimary, className }] · data · rowKey · loading · pageSize · defaultSort · selectable + selectedKeys + onSelectionChange · onRowClick · dense · striped · stickyHeader · mobileLayout (cards | scroll) · toolbar · footer · emptyTitle · emptyDescription · emptyAction · caption"
    >
      <Row label="bật / tắt">
        {toggle('dense', dense, setDense)}
        {toggle('striped', striped, setStriped)}
        {toggle('stickyHeader', sticky, setSticky)}
        {toggle('loading', loading, setLoading)}
        <Button size="sm" variant="outline" color="neutral" onClick={() => setMobileLayout(m => (m === 'cards' ? 'scroll' : 'cards'))}>mobileLayout: {mobileLayout}</Button>
      </Row>
      <DataTable
        caption="Danh sách thành viên"
        columns={columns}
        data={MEMBERS}
        pageSize={sticky ? undefined : 8}
        defaultSort={{ key: 'generation', direction: 'asc' }}
        selectable
        selectedKeys={selected}
        onSelectionChange={setSelected}
        loading={loading}
        dense={dense}
        striped={striped}
        stickyHeader={sticky}
        mobileLayout={mobileLayout}
        onRowClick={row => toast.info(`Mở hồ sơ ${row.name}`)}
        toolbar={(
          <>
            <strong className="uikit-toolbar-title">Thành viên</strong>
            <Badge color="neutral" size="sm">{MEMBERS.length}</Badge>
            {selected.length > 0 && (
              <>
                <Badge color="primary" onRemove={() => setSelected([])} removeLabel="Bỏ chọn tất cả">{selected.length} đã chọn</Badge>
                <Button size="sm" variant="soft" color="danger" icon={<Icon name="trash" />}>Xóa đã chọn</Button>
              </>
            )}
            <span className="uikit-spacer" />
            <Button size="sm" variant="outline" color="neutral" icon={<Icon name="download" />}>Xuất</Button>
            <Button size="sm" icon={<Icon name="plus" />}>Thêm</Button>
          </>
        )}
        footer={<span className="uikit-note">Mặc định sắp xếp theo Đời (defaultSort).</span>}
      />

      <h3 className="uikit-subtitle">Không phân trang, không chọn dòng, mobileLayout=scroll</h3>
      <DataTable columns={columns.slice(0, 4)} data={MEMBERS.slice(0, 4)} mobileLayout="scroll" dense />

      <h3 className="uikit-subtitle">Bảng rỗng (emptyTitle / emptyDescription / emptyAction)</h3>
      <DataTable
        columns={columns.slice(0, 3)}
        data={[]}
        emptyTitle="Chưa có thành viên"
        emptyDescription="Thêm thành viên đầu tiên để bắt đầu cây gia phả."
        emptyAction={<Button size="sm" icon={<Icon name="plus" />}>Thêm thành viên</Button>}
      />

      <h3 className="uikit-subtitle">Pagination dùng riêng (phân trang phía server)</h3>
      <Pagination page={page} pageCount={20} total={392} pageSize={20} onChange={setPage} />
      <Pagination page={page} pageCount={20} onChange={setPage} />
    </Section>
  );
}

function MiscSection() {
  return (
    <Section id="misc" title="Spinner · EmptyState" props="Spinner: size (sm | md | lg) · label — EmptyState: icon · title · description · action · compact">
      <Row label="spinner">
        <Spinner size="sm" /> <Spinner /> <Spinner size="lg" />
        <span style={{ color: 'var(--color-primary)' }}><Spinner size="lg" label="Đang tải" /></span>
        <span style={{ color: 'var(--color-success)' }}><Spinner /></span>
        <Button variant="outline" color="neutral" disabled icon={<Spinner size="sm" />}>Spinner trong nút</Button>
      </Row>
      <div className="uikit-grid">
        <div className="uikit-box"><EmptyState title="Mặc định" description="Icon hộp thư, có mô tả." /></div>
        <div className="uikit-box"><EmptyState compact title="Compact" description="Thu gọn khoảng cách." /></div>
        <div className="uikit-box"><EmptyState icon={<Icon name="calendar" size={28} />} title="Chưa có sự kiện" description="Icon tùy chỉnh + hành động." action={<Button size="sm" variant="soft" icon={<Icon name="plus" />}>Tạo sự kiện</Button>} /></div>
      </div>
    </Section>
  );
}

// ---------------------------------------------------------------- Page content
export default function UiShowcase() {
  return (
    <div className="uikit-layout">
      <nav className="uikit-toc" aria-label="Mục lục component">
        <p className="uikit-toc__title">Mục lục</p>
        {TOC.map(([id, label]) => <a key={id} href={`#ui-${id}`}>{label}</a>)}
      </nav>

      <div className="uikit-page">
        <header className="uikit-hero">
          <h1>Bộ giao diện dùng chung</h1>
          <p>Toàn bộ component và tùy chọn để kiểm tra. Mọi thứ ăn theo bảng màu đang chọn — đổi theme bên dưới, thu nhỏ cửa sổ (≤ 640px) để xem dạng mobile.</p>
        </header>

        <Section id="theme" title="Bảng màu" description="Lưu theo tài khoản, dùng lại trên mọi thiết bị." props="ThemePicker: compact">
          <ThemePicker />
          <div className="uikit-narrow"><ThemePicker compact /></div>
          <div className="uikit-swatches">
            {['primary', 'primary-dark', 'primary-light', 'primary-bg', 'on-primary', 'secondary', 'secondary-bg', 'accent', 'accent-bg', 'gold', 'gold-light', 'gold-dark',
              'bg', 'surface', 'surface-alt', 'surface-2', 'border', 'border-strong', 'text-primary', 'text-secondary', 'text-muted',
              'success', 'success-bg', 'warning', 'warning-bg', 'error', 'error-bg', 'info', 'info-bg'].map(token => (
              <div key={token} className="uikit-swatch">
                <span style={{ background: `var(--color-${token})` }} />
                <code>--color-{token}</code>
              </div>
            ))}
          </div>
        </Section>

        <ButtonSection />
        <BadgeSection />
        <TextFieldSection />
        <SelectSection />
        <PickerSection />
        <AlertSection />
        <ToastSection />
        <DialogSection />
        <ModalSection />
        <SheetSection />
        <TableSection />
        <MiscSection />
      </div>
    </div>
  );
}
