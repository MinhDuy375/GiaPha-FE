import { createContext, useContext } from 'react';

export const FeedbackContext = createContext(null);

const useFeedbackContext = () => {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error('Cần bọc ứng dụng trong <FeedbackProvider>.');
  return context;
};

/**
 * const { toast, confirm, alert } = useFeedback();
 * toast.success('Đã lưu'); toast.error('Lỗi', { title: 'Không lưu được' });
 * if (await confirm({ title: 'Xóa thành viên?', message: '...', variant: 'danger', confirmText: 'Xóa' })) { ... }
 * await alert({ title: 'Hoàn tất', message: '...', variant: 'success' });
 */
export const useFeedback = () => useFeedbackContext();
export const useToast = () => useFeedbackContext().toast;
export const useConfirm = () => useFeedbackContext().confirm;
