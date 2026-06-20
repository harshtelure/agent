import React, { useState, useRef, useEffect } from 'react';
import { ConversationListItem } from '../../services/models/agent-chat';
import { Text, IconButton, Tooltip, Button, DropdownMenuBody, DropdownMenuButton } from '@epam/uui';
import { Dropdown } from '@epam/uui-components';
import { ReactComponent as MoreIcon } from '@epam/assets/icons/navigation-more_vert-outline.svg';
import { ReactComponent as DeleteIcon } from '@epam/assets/icons/action-delete-outline.svg';
import { ReactComponent as EditIcon } from '@epam/assets/icons/content-edit-outline.svg';
import { ReactComponent as CheckIcon } from '@epam/assets/icons/notification-done-outline.svg';
import { ReactComponent as CloseIcon } from '@epam/assets/icons/navigation-close-outline.svg';
import { IoAdd, IoChevronForward, IoChevronBack } from 'react-icons/io5';
import { useAppMode } from '../../contexts/AppModeContext';
import styles from './ChatHistorySidebar.module.scss';

interface ChatHistorySidebarProps {
  conversations: ConversationListItem[];
  activeConvId: string | null;
  onSelect: (id: string) => void;
  onNewChat: () => void;
  onDelete: (id: string) => void;
  onRename: (id: string, title: string) => void;
  isCollapsed: boolean;
  onToggle: () => void;
}

const CollapseIcon = () => <IoChevronForward />;
const ExpandIcon = () => <IoChevronBack />;
const AddIcon = () => <IoAdd />;

const ChatBubbleIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
  </svg>
);

function formatRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  const diffHour = Math.floor(diffMs / 3_600_000);
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHour < 24) return `${diffHour}h ago`;
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

function getDateGroup(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDay = Math.floor(diffMs / 86_400_000);

  if (diffDay === 0) return 'Today';
  if (diffDay === 1) return 'Yesterday';
  if (diffDay < 7) return 'This Week';
  if (diffDay < 30) return 'This Month';
  return 'Older';
}

function groupConversations(conversations: ConversationListItem[]): Map<string, ConversationListItem[]> {
  const groups = new Map<string, ConversationListItem[]>();
  for (const c of conversations) {
    const group = getDateGroup(c.updated_at);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(c);
  }
  return groups;
}

const ChatHistorySidebar: React.FC<ChatHistorySidebarProps> = ({
  conversations,
  activeConvId,
  onSelect,
  onNewChat,
  onDelete,
  onRename,
  isCollapsed,
  onToggle,
}) => {
  const { isSelfService } = useAppMode();
  const groups = groupConversations(conversations);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const editInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editingId && editInputRef.current) {
      editInputRef.current.focus();
      editInputRef.current.select();
    }
  }, [editingId]);

  const startRename = (c: ConversationListItem) => {
    setEditingId(c.id);
    setEditTitle(c.title || '');
  };

  const confirmRename = () => {
    if (editingId && editTitle.trim()) {
      onRename(editingId, editTitle.trim());
    }
    setEditingId(null);
    setEditTitle('');
  };

  const cancelRename = () => {
    setEditingId(null);
    setEditTitle('');
  };

  return (
    <div className={`${styles.sidebar} ${isCollapsed ? styles.collapsed : ''}`}>
      <Tooltip content={isCollapsed ? 'Expand chat history' : 'Collapse'} placement="left">
        <IconButton
          cx={styles.toggleBtn}
          icon={isCollapsed ? ExpandIcon : CollapseIcon}
          onClick={onToggle}
        />
      </Tooltip>

      {!isCollapsed && (
        <>
          <div className={styles.header}>
            <Text cx={styles.headerTitle} fontSize="12" fontWeight="600">
              Chat History
            </Text>
            <Tooltip content="New Chat" placement="bottom">
              <Button
                cx={styles.newChatBtn}
                icon={AddIcon}
                onClick={onNewChat}
                color="primary"
                fill="solid"
                size="24"
              />
            </Tooltip>
          </div>

          <div className={styles.list}>
            {conversations.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>
                  <ChatBubbleIcon />
                </div>
                <Text cx={styles.emptyText} fontSize="12" color="secondary">
                  No conversations yet
                </Text>
                <Text cx={styles.emptyHint} fontSize="10" color="disabled">
                  Start chatting to see history here
                </Text>
              </div>
            ) : (
              Array.from(groups.entries()).map(([group, items]) => (
                <div key={group} className={styles.group}>
                  <div className={styles.groupLabel}>{group}</div>
                  {items.map((c) => (
                    <div
                      key={c.id}
                      className={`${styles.item} ${c.id === activeConvId ? styles.itemActive : ''}`}
                    >
                      {editingId === c.id ? (
                        <div className={styles.editRow}>
                          <input
                            ref={editInputRef}
                            className={styles.editInput}
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') confirmRename();
                              if (e.key === 'Escape') cancelRename();
                            }}
                          />
                          <IconButton
                            icon={CheckIcon}
                            onClick={confirmRename}
                            cx={styles.editAction}
                          />
                          <IconButton
                            icon={CloseIcon}
                            onClick={cancelRename}
                            cx={styles.editAction}
                          />
                        </div>
                      ) : (
                        <>
                          <button
                            className={styles.itemBtn}
                            onClick={() => onSelect(c.id)}
                            title={c.title || 'Untitled'}
                          >
                            <span className={styles.itemIcon}><ChatBubbleIcon /></span>
                            <div className={styles.itemContent}>
                              <span className={styles.itemTitle}>{c.title || 'Untitled'}</span>
                              <span className={styles.itemTime}>{formatRelativeTime(c.updated_at)}</span>
                            </div>
                          </button>
                          {!isSelfService && (
                            <div className={styles.itemActions}>
                              <Dropdown
                                renderTarget={(props) => (
                                  <IconButton
                                    {...props}
                                    icon={MoreIcon}
                                    cx={styles.moreBtn}
                                  />
                                )}
                                renderBody={(bodyProps) => (
                                  <DropdownMenuBody {...bodyProps} cx={styles.menuBody}>
                                    <DropdownMenuButton
                                      caption="Rename"
                                      icon={EditIcon}
                                      onClick={() => { startRename(c); bodyProps.onClose(); }}
                                    />
                                    <DropdownMenuButton
                                      caption="Delete"
                                      icon={DeleteIcon}
                                      cx={styles.deleteBtn}
                                      onClick={() => { onDelete(c.id); bodyProps.onClose(); }}
                                    />
                                  </DropdownMenuBody>
                                )}
                                placement="bottom-end"
                              />
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </>
      )}
    </div>
  );
};

export { ChatHistorySidebar };
