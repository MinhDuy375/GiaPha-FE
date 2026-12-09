import * as XLSX from 'xlsx';

const normalizeImportValue = (value) => String(value ?? '').trim().replace(/\s+/g, ' ');
const normalizeImportKey = (value) => normalizeImportValue(value).toLowerCase();

const getHeaderValue = (row, aliases) => {
  for (const alias of aliases) {
    const matched = Object.keys(row).find(key => normalizeImportKey(key) === normalizeImportKey(alias));
    if (matched !== undefined) return row[matched];
  }
  return '';
};

const parseGender = (value) => {
  const normalized = normalizeImportValue(value).toLowerCase();
  if (['nam', 'male', 'm', '1'].includes(normalized)) return 0;
  if (['nữ', 'nu', 'female', 'f', '2'].includes(normalized)) return 1;
  if (['khác', 'khac', 'other', '3', '0'].includes(normalized)) return 2;
  return 0;
};

const parseStatus = (value) => {
  const normalized = normalizeImportValue(value).toLowerCase();
  return !['đã mất', 'da mat', 'dead', 'đã qua đời', 'mat', 'false', '0'].includes(normalized);
};

const validateImportRow = (row, rowIndex, seenMembers) => {
  const errors = [];
  const fullName = normalizeImportValue(row.fullName);
  const memberKey = normalizeImportKey(row.memberKey || fullName);
  const generationLevel = Number.isFinite(Number(row.generationLevel)) ? Number(row.generationLevel) : 1;

  if (!fullName) errors.push('Thiếu họ và tên');
  if (seenMembers.has(memberKey)) errors.push('Mã định danh hoặc tên trùng lặp trong file');

  if (generationLevel < 1 || generationLevel > 30) errors.push('Đời phải từ 1 đến 30');

  if (row.birthYear && (row.birthYear < 1000 || row.birthYear > new Date().getFullYear() + 5)) {
    errors.push('Năm sinh không hợp lệ');
  }

  if (row.deathYear && row.birthYear && row.deathYear < row.birthYear) {
    errors.push('Năm mất không thể nhỏ hơn năm sinh');
  }

  if (row.fatherName && row.motherName && normalizeImportKey(row.fatherName) === normalizeImportKey(row.motherName)) {
    errors.push('Cha và mẹ không thể là cùng một người');
  }

  if (row.spouseName) {
    const spouseKey = normalizeImportKey(row.spouseName);
    if (spouseKey === memberKey) errors.push('Vợ/chồng không thể là chính người đang nhập');
    if (row.spouseName && row.fatherName && normalizeImportKey(row.spouseName) === normalizeImportKey(row.fatherName)) {
      errors.push('Vợ/chồng không thể đồng thời là cha của thành viên');
    }
    if (row.spouseName && row.motherName && normalizeImportKey(row.spouseName) === normalizeImportKey(row.motherName)) {
      errors.push('Vợ/chồng không thể đồng thời là mẹ của thành viên');
    }
  }

  const rootRows = [...seenMembers.values()].filter(item => item.generationLevel === 1).length;
  if (generationLevel === 1 && rootRows > 0 && row.gender === 0 && row.gender !== undefined) {
    const maleRootCount = [...seenMembers.values()].filter(item => item.generationLevel === 1 && item.gender === 0).length;
    const femaleRootCount = [...seenMembers.values()].filter(item => item.generationLevel === 1 && item.gender === 1).length;
    if (maleRootCount > 1 || femaleRootCount > 1) {
      errors.push('Đời 1 chỉ được có tối đa 1 nam và 1 nữ làm tổ phụ / tổ mẫu');
    }
  }

  if (row.fatherName && row.generationLevel === 1) {
    errors.push('Thành viên đời 1 không được có cha');
  }

  if (row.motherName && row.generationLevel === 1) {
    errors.push('Thành viên đời 1 không được có mẹ');
  }

  return {
    rowIndex,
    fullName,
    memberKey: row.memberKey || fullName,
    gender: row.gender,
    isAlive: row.isAlive,
    generationLevel,
    birthYear: row.birthYear,
    deathYear: row.deathYear,
    occupation: normalizeImportValue(row.occupation),
    currentResidence: normalizeImportValue(row.currentResidence),
    bio: normalizeImportValue(row.bio),
    fatherName: normalizeImportValue(row.fatherName),
    motherName: normalizeImportValue(row.motherName),
    spouseName: normalizeImportValue(row.spouseName),
    isValid: errors.length === 0,
    errors,
  };
};

/**
 * Xuất danh sách thành viên ra file Excel đẹp (.xlsx)
 */
export const exportMembersToExcel = (members, treeTitle = 'Gia Phả') => {
  const wb = XLSX.utils.book_new();

  // 1. Sheet Danh sách thành viên
  const memberData = members.map((m, index) => ({
    'STT': index + 1,
    'Họ và tên': m.fullName || '',
    'Giới tính': m.gender === 0 ? 'Nam' : m.gender === 1 ? 'Nữ' : 'Khác',
    'Thế hệ (Đời)': m.generationLevel || 1,
    'Năm sinh': m.birthYear || '',
    'Năm mất': m.deathYear || '',
    'Trạng thái': m.isAlive ? 'Còn sống' : 'Đã mất',
    'Nghề nghiệp': m.occupation || '',
    'Nơi ở hiện tại': m.currentResidence || '',
    'Tiểu sử / Ghi chú': m.bio || ''
  }));

  const wsMembers = XLSX.utils.json_to_sheet(memberData);

  // Chỉnh độ rộng cột tự động
  const memberCols = [
    { wch: 6 },  // STT
    { wch: 25 }, // Họ tên
    { wch: 12 }, // Giới tính
    { wch: 14 }, // Thế hệ
    { wch: 12 }, // Năm sinh
    { wch: 12 }, // Năm mất
    { wch: 14 }, // Trạng thái
    { wch: 20 }, // Nghề nghiệp
    { wch: 28 }, // Nơi ở
    { wch: 35 }  // Ghi chú
  ];
  wsMembers['!cols'] = memberCols;

  XLSX.utils.book_append_sheet(wb, wsMembers, 'Danh sách Thành viên');

  // 2. Sheet Thống kê chung
  const total = members.length;
  const maleCount = members.filter(m => m.gender === 0).length;
  const femaleCount = members.filter(m => m.gender === 1).length;
  const aliveCount = members.filter(m => m.isAlive).length;
  const deceasedCount = total - aliveCount;
  const maxGen = members.reduce((max, m) => Math.max(max, m.generationLevel || 1), 1);

  const statsData = [
    { 'Chỉ số': 'Tên Gia Phả', 'Giá trị': treeTitle },
    { 'Chỉ số': 'Ngày xuất báo cáo', 'Giá trị': new Date().toLocaleDateString('vi-VN') },
    { 'Chỉ số': 'Tổng số thành viên', 'Giá trị': total },
    { 'Chỉ số': 'Số lượng Nam', 'Giá trị': maleCount },
    { 'Chỉ số': 'Số lượng Nữ', 'Giá trị': femaleCount },
    { 'Chỉ số': 'Số người còn sống', 'Giá trị': aliveCount },
    { 'Chỉ số': 'Số người đã mất', 'Giá trị': deceasedCount },
    { 'Chỉ số': 'Số thế hệ (Đời)', 'Giá trị': maxGen }
  ];

  const wsStats = XLSX.utils.json_to_sheet(statsData);
  wsStats['!cols'] = [{ wch: 25 }, { wch: 30 }];
  XLSX.utils.book_append_sheet(wb, wsStats, 'Thống kê Tổng quan');

  // Tên file xuất
  const fileName = `GiaPha_${treeTitle.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`;
  XLSX.writeFile(wb, fileName);
};

/**
 * Tải file Excel mẫu để nhập hàng loạt thành viên
 */
export const downloadMemberTemplate = () => {
  const wb = XLSX.utils.book_new();

  const guideData = [
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '1. Cột "Họ và tên" là bắt buộc.' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '2. Cột "Giới tính": nhập "Nam", "Nữ" hoặc "Khác".' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '3. Cột "Đời": nhập số nguyên từ 1 đến 30. Đời 1 nên có tối đa 1 nam + 1 nữ để làm tổ phụ / tổ mẫu.' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '4. Cột "Cha", "Mẹ", "Vợ/Chồng" dùng tên hoặc mã định danh đã nhập trong cùng file. Nếu nhập tên, phải khớp chính xác.' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '5. Cột "Năm sinh" & "Năm mất": nhập số năm 4 chữ số.' },
    { 'HƯỚNG DẪN NHẬP DỮ LIỆU THÀNH VIÊN GIA PHẢ': '6. Không đổi tên các cột trong sheet "Dữ liệu nhập".' }
  ];
  const wsGuide = XLSX.utils.json_to_sheet(guideData);
  wsGuide['!cols'] = [{ wch: 100 }];
  XLSX.utils.book_append_sheet(wb, wsGuide, 'Hướng dẫn');

  const sampleData = [
    {
      'Mã định danh': 'T1',
      'Họ và tên': 'Nguyễn Văn An',
      'Giới tính': 'Nam',
      'Đời': 1,
      'Cha': '',
      'Mẹ': '',
      'Vợ/Chồng': 'Trần Thị Bình',
      'Năm sinh': 1940,
      'Năm mất': 2015,
      'Trạng thái': 'Đã mất',
      'Nghề nghiệp': 'Nông dân',
      'Nơi ở hiện tại': 'Hà Nội',
      'Ghi chú': 'Tổ phụ dòng họ'
    },
    {
      'Mã định danh': 'T2',
      'Họ và tên': 'Trần Thị Bình',
      'Giới tính': 'Nữ',
      'Đời': 1,
      'Cha': '',
      'Mẹ': '',
      'Vợ/Chồng': 'Nguyễn Văn An',
      'Năm sinh': 1943,
      'Năm mất': '',
      'Trạng thái': 'Còn sống',
      'Nghề nghiệp': 'Nội trợ',
      'Nơi ở hiện tại': 'Hà Nội',
      'Ghi chú': 'Tổ mẫu dòng họ'
    },
    {
      'Mã định danh': 'G1',
      'Họ và tên': 'Nguyễn Văn Cường',
      'Giới tính': 'Nam',
      'Đời': 2,
      'Cha': 'Nguyễn Văn An',
      'Mẹ': 'Trần Thị Bình',
      'Vợ/Chồng': 'Lê Thị Duyên',
      'Năm sinh': 1970,
      'Năm mất': '',
      'Trạng thái': 'Còn sống',
      'Nghề nghiệp': 'Kỹ sư',
      'Nơi ở hiện tại': 'TP. Hồ Chí Minh',
      'Ghi chú': 'Con trai trưởng'
    },
    {
      'Mã định danh': 'G2',
      'Họ và tên': 'Lê Thị Duyên',
      'Giới tính': 'Nữ',
      'Đời': 2,
      'Cha': '',
      'Mẹ': '',
      'Vợ/Chồng': 'Nguyễn Văn Cường',
      'Năm sinh': 1975,
      'Năm mất': '',
      'Trạng thái': 'Còn sống',
      'Nghề nghiệp': 'Giáo viên',
      'Nơi ở hiện tại': 'TP. Hồ Chí Minh',
      'Ghi chú': 'Vợ của Nguyễn Văn Cường'
    }
  ];

  const wsSample = XLSX.utils.json_to_sheet(sampleData);
  wsSample['!cols'] = [
    { wch: 16 }, { wch: 24 }, { wch: 12 }, { wch: 10 }, { wch: 18 }, { wch: 18 }, { wch: 16 },
    { wch: 12 }, { wch: 12 }, { wch: 18 }, { wch: 20 }, { wch: 26 }, { wch: 28 }
  ];
  XLSX.utils.book_append_sheet(wb, wsSample, 'Dữ liệu nhập');

  XLSX.writeFile(wb, 'Mau_Nhap_Thanh_Vien_Gia_Pha.xlsx');
};

/**
 * Đọc và parse dữ liệu từ file Excel upload
 */
export const parseExcelFile = (file) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = XLSX.read(data, { type: 'array' });

        let sheetName = workbook.SheetNames.find(name => name.toLowerCase().includes('dữ liệu') || name.toLowerCase().includes('du lieu') || name.toLowerCase().includes('thành viên') || name.toLowerCase().includes('thanh vien'));
        if (!sheetName) {
          sheetName = workbook.SheetNames.find(name => !name.toLowerCase().includes('hướng dẫn') && !name.toLowerCase().includes('huong dan')) || workbook.SheetNames[0];
        }

        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet, { defval: '', raw: false });

        const normalizeName = (value) => normalizeImportKey(value || '');

        const rows = rawJson
          .filter(row => Object.values(row).some(value => normalizeImportValue(value) !== ''))
          .map((row, idx) => {
            const memberKey = normalizeImportValue(getHeaderValue(row, ['Mã định danh', 'Mã', 'MemberId', 'ID', 'Code']) || '');
            const fullName = normalizeImportValue(getHeaderValue(row, ['Họ và tên', 'Họ tên', 'FullName', 'Full Name']) || '');
            const rawGender = normalizeImportValue(getHeaderValue(row, ['Giới tính', 'Gender']) || 'Nam');
            const gender = parseGender(rawGender);
            const isAlive = parseStatus(getHeaderValue(row, ['Trạng thái', 'Status']) || 'Còn sống');
            const generationLevel = Number(getHeaderValue(row, ['Đời', 'The he', 'Generation', 'GenerationLevel']) || 1) || 1;
            const birthYear = Number(getHeaderValue(row, ['Năm sinh', 'BirthYear']) || '') || null;
            const deathYear = Number(getHeaderValue(row, ['Năm mất', 'DeathYear']) || '') || null;
            const occupation = normalizeImportValue(getHeaderValue(row, ['Nghề nghiệp', 'Occupation']) || '');
            const currentResidence = normalizeImportValue(getHeaderValue(row, ['Nơi ở hiện tại', 'Nơi ở', 'Residence']) || '');
            const bio = normalizeImportValue(getHeaderValue(row, ['Ghi chú', 'Bio', 'Tiểu sử']) || '');
            const fatherName = normalizeImportValue(getHeaderValue(row, ['Cha', 'Father', 'Tên cha']) || '');
            const motherName = normalizeImportValue(getHeaderValue(row, ['Mẹ', 'Mother', 'Tên mẹ']) || '');
            const spouseName = normalizeImportValue(getHeaderValue(row, ['Vợ/Chồng', 'Spouse', 'Partner']) || '');

            return {
              rowIndex: idx + 2,
              memberKey,
              fullName,
              gender,
              isAlive,
              generationLevel,
              birthYear,
              deathYear,
              occupation,
              currentResidence,
              bio,
              fatherName,
              motherName,
              spouseName,
              errors: []
            };
          });

        const keyMap = new Map();
        for (const row of rows) {
          const key = normalizeName(row.memberKey || row.fullName);
          if (key && keyMap.has(key)) {
            row.errors.push('Mã định danh hoặc tên trùng lặp trong file');
          } else if (key) {
            keyMap.set(key, row);
          }
        }

        const nameMap = new Map();
        for (const row of rows) {
          const memberNameKey = normalizeName(row.fullName);
          if (memberNameKey) nameMap.set(memberNameKey, row);
        }

        const rootRows = rows.filter(row => row.generationLevel === 1);
        const maleRoot = rootRows.filter(row => row.gender === 0);
        const femaleRoot = rootRows.filter(row => row.gender === 1);
        if (maleRoot.length > 1 || femaleRoot.length > 1) {
          rootRows.forEach(row => {
            if (row.generationLevel === 1) row.errors.push('Đời 1 chỉ được có tối đa 1 nam và 1 nữ để làm tổ phụ / tổ mẫu');
          });
        }

        for (const row of rows) {
          if (!row.fullName) row.errors.push('Thiếu họ và tên');
          if (row.generationLevel < 1 || row.generationLevel > 30) row.errors.push('Đời phải từ 1 đến 30');
          if (row.birthYear && (row.birthYear < 1000 || row.birthYear > new Date().getFullYear() + 5)) row.errors.push('Năm sinh không hợp lệ');
          if (row.deathYear && row.birthYear && row.deathYear < row.birthYear) row.errors.push('Năm mất không thể nhỏ hơn năm sinh');
          if (row.generationLevel === 1 && row.fatherName) row.errors.push('Thành viên đời 1 không được có cha');
          if (row.generationLevel === 1 && row.motherName) row.errors.push('Thành viên đời 1 không được có mẹ');
          if (row.fatherName && row.motherName && normalizeName(row.fatherName) === normalizeName(row.motherName)) {
            row.errors.push('Cha và mẹ không thể là cùng một người');
          }
          if (row.spouseName && normalizeName(row.spouseName) === normalizeName(row.fullName)) {
            row.errors.push('Vợ/chồng không thể là chính người đang nhập');
          }
          if (row.spouseName && (normalizeName(row.spouseName) === normalizeName(row.fatherName) || normalizeName(row.spouseName) === normalizeName(row.motherName))) {
            row.errors.push('Vợ/chồng không thể đồng thời là cha hoặc mẹ');
          }

          const fatherRow = row.fatherName ? nameMap.get(normalizeName(row.fatherName)) || keyMap.get(normalizeName(row.fatherName)) : null;
          const motherRow = row.motherName ? nameMap.get(normalizeName(row.motherName)) || keyMap.get(normalizeName(row.motherName)) : null;
          const spouseRow = row.spouseName ? nameMap.get(normalizeName(row.spouseName)) || keyMap.get(normalizeName(row.spouseName)) : null;

          if (fatherRow && fatherRow.generationLevel >= row.generationLevel) row.errors.push('Cha phải ở thế hệ thấp hơn con');
          if (motherRow && motherRow.generationLevel >= row.generationLevel) row.errors.push('Mẹ phải ở thế hệ thấp hơn con');
          if (spouseRow && spouseRow.gender !== 2 && row.gender !== 2 && spouseRow.gender === row.gender) row.errors.push('Vợ/chồng cần khác giới tính');
        }

        const parsedRows = rows.map(row => ({
          rowIndex: row.rowIndex,
          memberKey: row.memberKey,
          fullName: row.fullName,
          gender: row.gender,
          isAlive: row.isAlive,
          generationLevel: row.generationLevel,
          birthYear: row.birthYear,
          deathYear: row.deathYear,
          occupation: row.occupation,
          currentResidence: row.currentResidence,
          bio: row.bio,
          fatherName: row.fatherName,
          motherName: row.motherName,
          spouseName: row.spouseName,
          isValid: row.errors.length === 0,
          errors: row.errors
        }));

        resolve(parsedRows);
      } catch (err) {
        reject(new Error('Lỗi khi đọc file Excel: ' + err.message));
      }
    };

    reader.onerror = (error) => reject(error);
    reader.readAsArrayBuffer(file);
  });
};
