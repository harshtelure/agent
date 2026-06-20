import React, { Dispatch, SetStateAction } from 'react';
import { IoSearch } from 'react-icons/io5';
import { ResponseCard } from '../ResponseCard';
import { ChatResponse } from '../../services/models';
import inputIcon from '../../static/images/input.png';
import aiIcon from '../../static/images/ai.png';
import styles from './ResponseContainer.module.scss';
import { TextToVoice } from '../TextToVoice';

// Icon wrapper component
const ActionSearchOutlineIcon = () => <IoSearch />;

interface ResponseContainerProps {
  messages: ChatResponse[];
  onClose?: () => void;
  textToVoice?: string;
  setTextToVoice?: Dispatch<SetStateAction<string>>;
}

const ResponseContainer: React.FC<ResponseContainerProps> = ({
  messages,
  onClose,
  textToVoice,
  setTextToVoice,
}) => (
  <div className={styles.responseContainer}>
    {onClose && (
      <button className={styles.closeButton} onClick={onClose} aria-label='Close'>
        &times;
      </button>
    )}
    {messages.length === 0 ? (
      <ResponseCard message={'How can I assist you today?'} />
    ) : (
      <>
        {/* <TextToVoice text={textToVoice} setTextToVoice={setTextToVoice} /> */}
        {messages.map((msg, idx) => (
          <div key={idx} className={styles.messageBlock}>
            <div className={styles.inputRow}>
              <div className={styles.inputBubble}>
                <span className={styles.inputIcon}>
                  <img src={inputIcon} alt='input icon' className={styles.inputImg} />
                </span>
                <span className={styles.inputText}>{msg.user_query}</span>
              </div>
            </div>
            <div className={styles.outputRow}>
              <span className={styles.outputIcon}>
                <img src={aiIcon} alt='ai icon' className={styles.outputImg} />
              </span>
              <div className={styles.outputBubble}>
                <span className={styles.outputText}>{msg?.message?.response_detailed}</span>
              </div>
            </div>
          </div>
        ))}
      </>
    )}
  </div>
);

export { ResponseContainer };
