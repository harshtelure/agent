import React, { useState, Dispatch, SetStateAction, useRef, useEffect } from 'react';
import { FaFlask } from 'react-icons/fa';
import { IoSend } from 'react-icons/io5';
import { ChatClient } from '../../services/api';
import { ChatResponse } from '../../services/models';
import { ModeType } from 'app-constants';
import styles from './InputTextArea.module.scss';

// Icon wrapper component
const TelegramFillIcon = ({ className }: { className?: string }) => (
  <IoSend className={className} />
);

interface InputTextAreaProps {
  queryText?: string;
  setQueryText: Dispatch<SetStateAction<string>>;
  mode: ModeType;
  setMode: Dispatch<SetStateAction<ModeType>>;
  setMessages: Dispatch<SetStateAction<ChatResponse[]>>;
  setTextToVoice: Dispatch<SetStateAction<string>>;
}

const InputTextArea: React.FC<InputTextAreaProps> = ({
  queryText,
  setQueryText,
  mode,
  setMode,
  setMessages,
  setTextToVoice,
}) => {
  const [isLoading, setIsLoading] = useState(false);
  const textareaRef = useRef(null);

  const handleSend = async () => {
    if (!queryText || !queryText.trim()) return;
    setIsLoading(true);
    try {
      const result: any = await ChatClient.getAssistanceByChatAsText(queryText);
      setMessages((prev) => [...prev, { ...result }]);
      if (result?.message?.response_concise) {
        setTextToVoice(result?.message?.response_concise);
      }
    } catch (error) {
      // Error is handled by not setting messages
    } finally {
      setIsLoading(false);
      setQueryText('');
    }
  };

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current?.focus();
        textareaRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
    return () => clearTimeout(timeout);
  }, []);

  return (
    <>
      <div className={styles.askAnythingContainer}>
        <div className={styles.askAnythingInner}>
          <textarea
            ref={textareaRef}
            rows={3}
            tabIndex={0}
            cols={40}
            className={styles.askAnythingTextarea}
            placeholder='Ask anything...'
            value={isLoading ? 'Loading...' : queryText}
            onChange={(e) => {
              setQueryText(e.target.value);
            }}
            disabled={isLoading}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                if (!isLoading && queryText && queryText.trim()) handleSend();
              }
            }}
          />
          <div className={styles.buttonRow}>
            <button
              type='button'
              className={`${styles.cardSearchIcon} ${
                mode === ModeType.RESEARCH ? styles.active : ''
              }`}
              onClick={() => setMode(ModeType.RESEARCH)}
            >
              <FaFlask className={styles.flaskIcon} />
            </button>

            <button
              className={styles.sendBtn}
              onClick={handleSend}
              disabled={isLoading || !queryText || !queryText.trim()}
            >
              <TelegramFillIcon className={styles.telegramIcon} />
            </button>
          </div>
        </div>
      </div>
      <div className={styles.footerButtonRow}></div>
    </>
  );
};

export { InputTextArea };
