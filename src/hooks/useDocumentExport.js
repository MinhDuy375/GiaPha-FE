import { useCallback, useState } from 'react';
import { useFeedback } from '../components/ui';

/**
 * Quản lý một lần xuất PDF / in mẫu văn bản tài chính.
 * Dùng: const { job, busy, run, done } = useDocumentExport(); run(node, { action, fileName, title, orientation });
 * rồi render <DocumentExporter job={job} onDone={done} />.
 */
export default function useDocumentExport() {
  const { toast } = useFeedback();
  const [job, setJob] = useState(null);
  const run = useCallback((node, options) => setJob({ node, action: 'pdf', orientation: 'portrait', ...options }), []);
  const done = useCallback(error => {
    if (error) toast.error(error.message || 'Không tạo được file.');
    else if (job?.action === 'pdf') toast.success('Đã xuất file PDF.');
    setJob(null);
  }, [toast, job]);
  return { job, busy: Boolean(job), run, done };
}
