import { useCallback, useEffect, useState } from 'react';
import financeService from '../services/financeService';

const EMPTY = { funds: [], incomeCategories: [], expenseCategories: [], members: [], events: [], halls: [], graves: [], campaigns: [], lockDate: null };

/** Dữ liệu tra cứu dùng chung cho các màn tài chính (quỹ, danh mục, thành viên...). */
export default function useFinanceLookups() {
  const [lookups, setLookups] = useState(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const reload = useCallback(() => financeService.getLookups()
    .then(data => { setLookups({ ...EMPTY, ...data }); setError(''); })
    .catch(exception => setError(exception?.response?.data?.message || 'Không tải được dữ liệu tài chính.'))
    .finally(() => setLoading(false)), []);
  useEffect(() => { reload(); }, [reload]);
  return { lookups, loading, error, reload };
}
