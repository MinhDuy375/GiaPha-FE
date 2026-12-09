import { useCallback, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import ChatPane from '../components/messaging/ChatPane';
import ConversationList from '../components/messaging/ConversationList';
import NewConversationModal from '../components/messaging/NewConversationModal';
import { Avatar } from '../components/messaging/messagingUi';
import { Button, Icon, useIsMobile } from '../components/ui';
import { useMessaging } from '../contexts/messagingContextValue';
import '../styles/messages.css';

// Nhắn tin & trao đổi nội bộ dòng họ: danh sách hội thoại bên trái, khung chat bên phải (mobile: chuyển màn).
export default function Messages() {
  const { conversationId } = useParams();
  const [searchParams] = useSearchParams();
  const initialSeq = Number(searchParams.get('seq')) || null;
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const { conversations, loaded, myUserId, connectionState, refreshConversations } = useMessaging();
  const [newOpen, setNewOpen] = useState(false);

  const select = useCallback((id) => navigate(`/messages/${id}`), [navigate]);
  const backToList = useCallback(() => navigate('/messages'), [navigate]);
  const onLeft = useCallback(() => { refreshConversations(); navigate('/messages', { replace: true }); }, [navigate, refreshConversations]);

  const onCreated = async (id) => {
    setNewOpen(false);
    await refreshConversations();
    navigate(`/messages/${id}`);
  };

  const showList = !isMobile || !conversationId;
  const showChat = !isMobile || Boolean(conversationId);

  return (
    <div className="page">
      <Navbar />
      <main className="page-content msg-page">
        <div className={`msg-shell ${conversationId ? 'has-active' : ''}`}>
          {showList && (
            <ConversationList
              conversations={conversations}
              loaded={loaded}
              activeId={conversationId}
              myUserId={myUserId}
              connectionState={connectionState}
              onSelect={select}
              onNew={() => setNewOpen(true)}
            />
          )}
          {showChat && (conversationId ? (
            <ChatPane
              key={`${conversationId}:${initialSeq || ""}`}
              conversationId={conversationId}
              initialSeq={initialSeq}
              onBack={isMobile ? backToList : null}
              onLeft={onLeft}
            />
          ) : (
            <section className="msg-chat msg-chat--empty">
              <div className="msg-center msg-welcome">
                <Avatar kind="general" size={72} />
                <h2>Trao đổi trong dòng họ</h2>
                <p>Chọn một cuộc trò chuyện ở bên trái, hoặc bắt đầu nhắn tin với người thân.</p>
                <Button icon={<Icon name="plus" size={16} />} onClick={() => setNewOpen(true)}>Trò chuyện mới</Button>
              </div>
            </section>
          ))}
        </div>
      </main>
      {newOpen && <NewConversationModal onClose={() => setNewOpen(false)} onCreated={onCreated} />}
    </div>
  );
}
