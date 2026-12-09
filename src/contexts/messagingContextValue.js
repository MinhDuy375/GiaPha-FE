import { createContext, useContext } from 'react';

// Tách khỏi MessagingContext.jsx để file provider chỉ export component (fast refresh)
export const MessagingContext = createContext(null);

export const useMessaging = () => useContext(MessagingContext);
