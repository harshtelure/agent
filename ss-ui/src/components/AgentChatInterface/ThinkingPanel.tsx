import React, { useEffect, useRef, useState } from 'react';
import {
  IoChevronDown,
  IoFlashOutline,
  IoMapOutline,
  IoSearchOutline,
  IoCheckmarkCircleOutline,
  IoSparklesOutline,
  IoPaperPlaneOutline,
  IoGitNetworkOutline,
  IoGitMergeOutline,
  IoDocumentTextOutline,
  IoCogOutline,
  IoListOutline,
} from 'react-icons/io5';
import { ThinkingStep } from '../../services/models/agent-chat';
import styles from './ThinkingPanel.module.scss';

interface ThinkingPanelProps {
  steps: ThinkingStep[];
  isStreaming: boolean;
  collapsed: boolean;
  onToggleCollapse: () => void;
  startTimeMs?: number;
}

function getStepIcon(nodeId: string): React.ReactNode {
  const id = nodeId.toLowerCase();
  if (id.includes('classify') || id.includes('intent')) return <IoFlashOutline size={13} />;
  if (id.includes('select') || id.includes('strategy') || id.includes('route')) return <IoGitNetworkOutline size={13} />;
  if (id.includes('plan')) return <IoMapOutline size={13} />;
  if (id.includes('executor') || id.includes('retriev') || id.includes('search') || id.includes('fetch') || id.includes('fast_retrieval')) return <IoSearchOutline size={13} />;
  if (id.includes('join') || id.includes('merge')) return <IoGitMergeOutline size={13} />;
  if (id.includes('evaluat') || id.includes('judge') || id.includes('suffici') || id.includes('finding')) return <IoCheckmarkCircleOutline size={13} />;
  if (id.includes('document') || id.includes('prepare')) return <IoDocumentTextOutline size={13} />;
  if (id.includes('analyz') || id.includes('query') || id.includes('generat') || id.includes('answer')) return <IoSparklesOutline size={13} />;
  if (id.includes('final') || id.includes('action') || id.includes('output')) return <IoPaperPlaneOutline size={13} />;
  if (id.includes('task') || id.includes('prep')) return <IoListOutline size={13} />;
  return <IoCogOutline size={13} />;
}

export function ThinkingPanel({ steps, isStreaming, collapsed, onToggleCollapse, startTimeMs }: ThinkingPanelProps) {
  const [elapsed, setElapsed] = useState(0);
  const startRef = useRef<number>(startTimeMs ?? Date.now());

  useEffect(() => {
    if (startTimeMs) startRef.current = startTimeMs;
  }, [startTimeMs]);

  useEffect(() => {
    if (!isStreaming) return;
    const timer = setInterval(() => {
      setElapsed(Math.floor((Date.now() - startRef.current) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [isStreaming]);

  const doneCount = steps.filter(s => s.status === 'done').length;
  const hasActiveStep = steps.some(s => s.status === 'active');

  const headerLabel = isStreaming
    ? 'Processing query...'
    : `Analysis complete · ${doneCount} step${doneCount !== 1 ? 's' : ''}`;

  return (
    <div className={styles.panel}>
      <button
        className={styles.header}
        onClick={onToggleCollapse}
        aria-expanded={!collapsed}
        aria-label="Toggle thinking steps"
      >
        <span className={styles.headerLeft}>
          <span className={styles.sparkle}>✦</span>
          <span className={styles.headerLabel}>{headerLabel}</span>
          {isStreaming && hasActiveStep && <span className={styles.liveDot} aria-hidden="true" />}
        </span>
        <span className={styles.headerRight}>
          {elapsed > 0 && (
            <span className={styles.elapsedTimer}>{elapsed}s</span>
          )}
          <IoChevronDown
            className={`${styles.chevron} ${collapsed ? styles.chevronCollapsed : ''}`}
            size={14}
          />
        </span>
      </button>

      {!collapsed && (
        <div className={styles.stepList} role="log" aria-live="polite">
          {steps.map((step, i) => (
            <div key={step.id} className={styles.stepRow}>
              <div className={styles.markerCol}>
                <span className={`${styles.stepIconMarker} ${step.status === 'active' ? styles.stepIconMarkerActive : step.status === 'done' ? styles.stepIconMarkerDone : ''}`}>
                  {getStepIcon(step.id)}
                </span>
                {i < steps.length - 1 && <span className={styles.connector} aria-hidden="true" />}
              </div>
              <div className={`${styles.contentCol} ${i === steps.length - 1 ? styles.contentColLast : ''}`}>
                <span className={`${styles.stepTitle} ${step.status === 'active' ? styles.stepTitleActive : step.status === 'done' ? styles.stepTitleDone : ''}`}>
                  {step.title}
                </span>
                {step.detail && step.status === 'done' && (
                  <span className={styles.stepDetail}>{step.detail}</span>
                )}
                {step.streamedContent && step.status === 'active' && (
                  <pre className={styles.streamedContent}>{step.streamedContent}</pre>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
