import { useEffect, useState } from 'react';
import masterDataService from '../services/masterDataService';

// Danh mục dùng chung lấy từ Master Data (QTV hệ thống sửa tên hiển thị được).
// DataValue là mã cố định mà code dựa vào; giá trị mặc định dưới đây chỉ dùng khi chưa tải được API.
export const MASTER_DEFAULTS = {
  GENDER: [{ name: 'Nam', dataValue: '0' }, { name: 'Nữ', dataValue: '1' }, { name: 'Khác', dataValue: '2' }],
  REPEAT: [{ name: 'Không lặp lại', dataValue: '0' }, { name: 'Hàng tháng', dataValue: '1' }, { name: 'Hàng năm', dataValue: '2' }],
  CALENDAR: [{ name: 'Lịch dương', dataValue: '0' }, { name: 'Lịch âm', dataValue: '1' }],
  EVT_STATUS: [{ name: 'Sắp diễn ra', dataValue: 'upcoming' }, { name: 'Đã diễn ra', dataValue: 'past' }],
  REL_TYPE: [{ name: 'Cha/mẹ - con', dataValue: 'parent_child' }, { name: 'Con nuôi', dataValue: 'adopted_child' }, { name: 'Vợ/chồng', dataValue: 'spouse' }],
  LIVE_STAT: [{ name: 'Còn sống', dataValue: 'alive' }, { name: 'Đã mất', dataValue: 'deceased' }],
  VISIBILITY: [{ name: 'Công khai', dataValue: 'public' }, { name: 'Không công khai', dataValue: 'private' }],
  SOCIAL: [
    { name: 'Facebook', dataValue: 'facebook' }, { name: 'Zalo', dataValue: 'zalo' }, { name: 'TikTok', dataValue: 'tiktok' },
    { name: 'YouTube', dataValue: 'youtube' }, { name: 'Instagram', dataValue: 'instagram' }, { name: 'LinkedIn', dataValue: 'linkedin' },
    { name: 'Website', dataValue: 'website' }, { name: 'Khác', dataValue: 'other' },
  ],
  CAREER: [{ name: 'Sự kiện', dataValue: 'event' }, { name: 'Giáo dục', dataValue: 'education' }, { name: 'Nghề nghiệp', dataValue: 'work' }],
};

const cache = new Map();

export function loadMasterOptions(dataKey) {
  if (!cache.has(dataKey)) {
    cache.set(dataKey, masterDataService.getOptions(dataKey)
      .then(rows => (rows?.length ? rows : MASTER_DEFAULTS[dataKey] || []))
      .catch(() => { cache.delete(dataKey); return MASTER_DEFAULTS[dataKey] || []; }));
  }
  return cache.get(dataKey);
}

export function useMasterOptions(dataKey) {
  const [options, setOptions] = useState(() => MASTER_DEFAULTS[dataKey] || []);
  useEffect(() => {
    let active = true;
    loadMasterOptions(dataKey).then(rows => { if (active) setOptions(rows); });
    return () => { active = false; };
  }, [dataKey]);
  return options;
}

/** Tên hiển thị của một mã (so sánh dạng chuỗi để dùng được cho cả số 0/1/2). */
export function optionName(options, value, fallback = '') {
  if (value === null || value === undefined || value === '') return fallback;
  return options.find(option => option.dataValue === String(value))?.name ?? fallback ?? String(value);
}
