import { useState } from 'react';
import { API_ORIGIN } from '../services/api';
import DeceasedProfileMap from './DeceasedProfileMap';
import { Alert, Badge, Button, EmptyState, FileInput, Icon, ModalShell, Tabs } from './ui';
import '../styles/deceasedProfiles.css';

const dateText = value => value ? new Date(value).toLocaleDateString('vi-VN') : 'Chưa cập nhật';
const ageOf = member => {
  if (!member?.birthDateSolar || !member?.deathDateSolar) return null;
  const birth = new Date(member.birthDateSolar);
  const death = new Date(member.deathDateSolar);
  if (Number.isNaN(birth.getTime()) || Number.isNaN(death.getTime()) || death < birth) return null;
  return death.getFullYear() - birth.getFullYear() -
    (death.getMonth() < birth.getMonth() || (death.getMonth() === birth.getMonth() && death.getDate() < birth.getDate()) ? 1 : 0);
};
const asset = value => value?.startsWith('http') ? value : `${API_ORIGIN}${value}`;

function Info({ label, children }) {
  return <div className="deceased-detail-item"><span>{label}</span><strong>{children || 'Chưa cập nhật'}</strong></div>;
}

export default function DeceasedProfileDetailModal({
  detail,
  onClose,
  onPlaceholder,
  onUploadImage,
  onDeleteImage,
  canManage,
  initialTab = 'member',
}) {
  const [tab, setTab] = useState(initialTab);
  const [lightboxIndex, setLightboxIndex] = useState(-1);
  const [progress, setProgress] = useState(null);
  const [imageError, setImageError] = useState('');
  const profile = detail?.profile;
  if (!profile) return null;
  const member = profile.member;
  const age = ageOf(member);
  const photos = detail.images || [];
  const lightbox = photos[lightboxIndex] || null;
  const hasCoordinates = profile.latitude != null && profile.longitude != null;

  const upload = async files => {
    if (!files.length) return;
    setImageError('');
    let done = 0;
    setProgress({ done, total: files.length });
    try {
      for (const file of files) {
        await onUploadImage(file);
        done += 1;
        setProgress({ done, total: files.length });
      }
    } catch (exception) {
      setImageError(`${done ? `Đã tải ${done} ảnh. ` : ''}${exception.response?.data?.message || 'Không thể tải ảnh lên.'}`);
    } finally {
      setProgress(null);
    }
  };

  const placeholder = title => onPlaceholder(`${title} — Chức năng đang được tích hợp.`);
  const stepPhoto = delta => setLightboxIndex(index => (index + delta + photos.length) % photos.length);

  return (
    <>
      <ModalShell
        open
        onClose={onClose}
        size="xl"
        title="Hồ sơ thành viên đã mất & mộ phần"
        subtitle={`${member.fullName} · Đời thứ ${member.generationLevel}`}
        icon={<Icon name="grave" />}
        busy={Boolean(progress)}
        bodyClassName="deceased-detail-body"
        footer={<>
          <span className="deceased-updated" style={{ marginRight: 'auto' }}>Cập nhật: {profile.updatedByName || 'Chưa rõ'} · {dateText(profile.updatedAt)}</span>
          <Button variant="outline" color="neutral" icon={<Icon name="edit" />} onClick={() => placeholder('Ghi nhật ký')}>Ghi nhật ký</Button>
          <Button onClick={onClose}>Đóng</Button>
        </>}
      >
        <Tabs
          value={tab}
          onChange={setTab}
          aria-label="Chi tiết hồ sơ"
          items={[
            { value: 'member', label: 'Thông tin người mất', icon: <Icon name="user" /> },
            { value: 'grave', label: 'Chi tiết mộ phần', icon: <Icon name="grave" /> },
            { value: 'map', label: 'Bản đồ & hình ảnh', icon: <Icon name="map-pin" />, count: photos.length || undefined },
          ]}
        />
        <div style={{ paddingTop: 16 }}>
          {tab === 'member' && (
            <div className="deceased-person-layout">
              <div className="deceased-person-photo">
                <img src={member.avatarUrl ? asset(member.avatarUrl) : member.gender === 1 ? '/women.jpg' : '/man.jpg'} alt={`Ảnh ${member.fullName}`} />
                {age !== null && <Badge color={age >= 60 ? 'accent' : 'secondary'} shape="rounded" style={{ marginTop: 10 }}>{age >= 60 ? 'Hưởng thọ' : 'Hưởng dương'} {age} tuổi</Badge>}
              </div>
              <div className="deceased-detail-grid">
                <Info label="Họ tên">{member.fullName}</Info>
                <Info label="Tên húy">{member.tabooName}</Info>
                <Info label="Tên tự">{member.courtesyName}</Info>
                <Info label="Thụy hiệu">{profile.posthumousTitle}</Info>
                <Info label="Ngày sinh dương lịch">{dateText(member.birthDateSolar)}</Info>
                <Info label="Ngày sinh âm lịch">{member.birthDateLunar || 'Chưa cập nhật'}</Info>
                <Info label="Ngày mất dương lịch">{dateText(member.deathDateSolar)}</Info>
                <Info label="Ngày mất âm lịch">{member.deathDateLunar || 'Chưa cập nhật'}</Info>
                <Info label="Tuổi">{age === null ? 'Chưa đủ dữ liệu' : `${age >= 60 ? 'Hưởng thọ' : 'Hưởng dương'} ${age} tuổi`}</Info>
                <Info label="Người đại diện nhang khói">{profile.incenseContactName}</Info>
                <Info label="Điện thoại liên hệ">{profile.incenseContactPhone && <a href={`tel:${profile.incenseContactPhone}`}>{profile.incenseContactPhone}</a>}</Info>
                <Info label="Tiểu sử">{member.biography}</Info>
                <Info label="Điếu văn">{profile.obituary}</Info>
                <Info label="Di nguyện">{profile.finalWish}</Info>
              </div>
              <div className="deceased-placeholder-actions deceased-field--wide">
                <Button variant="outline" color="neutral" icon={<Icon name="tree" />} onClick={() => placeholder('Xem vị trí trên cây gia phả')}>Xem vị trí trên cây gia phả</Button>
              </div>
            </div>
          )}

          {tab === 'grave' && (
            <div className="deceased-detail-grid">
              <Info label="Loại mộ">{profile.graveType}</Info>
              <Info label="Trạng thái">{profile.graveStatus}</Info>
              <Info label="Ngày an táng">{dateText(profile.intermentDate)}</Info>
              <Info label="Ngày cát táng / cải táng">{dateText(profile.reintermentDate)}</Info>
              <Info label="Chất liệu">{profile.material}</Info>
              <Info label="Kích thước">{[profile.lengthMeters, profile.widthMeters, profile.heightMeters].some(value => value != null) ? `${profile.lengthMeters ?? '—'} × ${profile.widthMeters ?? '—'} × ${profile.heightMeters ?? '—'} m` : 'Chưa cập nhật'}</Info>
              <Info label="Hướng mộ">{profile.orientation}</Info>
              <Info label="Nghĩa trang">{profile.cemeteryName}</Info>
              <Info label="Khu">{profile.cemeteryArea}</Info>
              <Info label="Dãy">{profile.rowName}</Info>
              <Info label="Lô">{profile.lotName}</Info>
              <Info label="Số mộ">{profile.graveNumber}</Info>
              <Info label="Tên vị trí">{profile.locationName}</Info>
              <Info label="Ghi chú">{profile.notes}</Info>
              <div className="deceased-placeholder-actions deceased-field--wide">
                <Button variant="outline" color="neutral" icon={<Icon name="book" />} onClick={() => placeholder('Nhật ký chăm sóc / Tu bổ')}>Nhật ký chăm sóc / Tu bổ</Button>
              </div>
            </div>
          )}

          {tab === 'map' && (
            <div className="deceased-map-gallery">
              {hasCoordinates ? (
                <>
                  <DeceasedProfileMap latitude={profile.latitude} longitude={profile.longitude} name={member.fullName} />
                  <div className="deceased-map-actions">
                    <span>Tọa độ: {profile.latitude}, {profile.longitude}</span>
                    <Button as="a" icon={<Icon name="map-pin" />} href={`https://www.google.com/maps/dir/?api=1&destination=${profile.latitude},${profile.longitude}`} target="_blank" rel="noreferrer">Chỉ đường</Button>
                  </div>
                </>
              ) : <EmptyState compact icon={<Icon name="map-pin" size={22} />} title="Chưa ghim tọa độ" description="Chỉnh sửa hồ sơ để chọn vị trí trên bản đồ." />}
              <div className="deceased-gallery-heading">
                <div><h3>Hình ảnh thực tế</h3><span>Ảnh bia mộ, khu mộ và lối vào.</span></div>
                {progress && <Badge color="primary" dot>Đang tải {progress.done}/{progress.total}</Badge>}
              </div>
              {canManage && <FileInput
                compact
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif"
                value={[]}
                onChange={upload}
                disabled={Boolean(progress)}
                hint="Ảnh được tải lên ngay khi chọn"
                preview={false}
              />}
              {imageError && <Alert variant="error" compact onClose={() => setImageError('')}>{imageError}</Alert>}
              {photos.length ? (
                <div className="deceased-photo-grid">
                  {photos.map((photo, index) => (
                    <figure key={photo.id}>
                      <button type="button" className="deceased-photo-open" onClick={() => setLightboxIndex(index)} aria-label={`Phóng to ${photo.caption || photo.fileName}`}>
                        <img src={asset(photo.fileUrl)} alt={photo.caption || photo.fileName} loading="lazy" />
                      </button>
                      <figcaption>{photo.caption || photo.fileName}</figcaption>
                      {canManage && <Button size="sm" variant="text" color="danger" icon={<Icon name="trash" />} onClick={() => onDeleteImage(photo.id)}>Xóa ảnh</Button>}
                    </figure>
                  ))}
                </div>
              ) : <EmptyState compact icon={<Icon name="images" size={22} />} title="Chưa có hình ảnh" />}
            </div>
          )}
        </div>
      </ModalShell>

      <ModalShell
        open={Boolean(lightbox)}
        onClose={() => setLightboxIndex(-1)}
        size="lg"
        title={lightbox?.caption || lightbox?.fileName}
        subtitle={photos.length > 1 ? `${lightboxIndex + 1}/${photos.length}` : undefined}
        footer={photos.length > 1 && <>
          <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronLeft" />} title="Ảnh trước" onClick={() => stepPhoto(-1)} />
          <Button variant="outline" color="neutral" iconOnly icon={<Icon name="chevronRight" />} title="Ảnh sau" onClick={() => stepPhoto(1)} />
        </>}
      >
        {lightbox && <img src={asset(lightbox.fileUrl)} alt={lightbox.caption || lightbox.fileName} style={{ display: 'block', maxWidth: '100%', maxHeight: '70vh', margin: '0 auto', objectFit: 'contain', borderRadius: 'var(--radius-md)' }} />}
      </ModalShell>
    </>
  );
}
