import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useHistory } from 'react-router-dom';
import { useProject } from '../../contexts';
import styles from './SearchSpotlight.module.scss';

const SearchIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
  </svg>
);

const ProjectIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
  </svg>
);

const getInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
};

interface SearchSpotlightProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SearchSpotlight: React.FC<SearchSpotlightProps> = ({ isOpen, onClose }) => {
  const { projects, selectProject } = useProject();
  const history = useHistory();
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filtered = query.trim().length === 0
    ? projects
    : projects.filter(p => {
        const q = query.toLowerCase();
        return (
          p.name.toLowerCase().includes(q) ||
          p.project_key.toLowerCase().includes(q) ||
          (p.description ?? '').toLowerCase().includes(q) ||
          (p.owner_email ?? '').toLowerCase().includes(q)
        );
      });

  const handleSelect = useCallback((projectId: string) => {
    selectProject(projectId);
    history.push('/overview');
    onClose();
  }, [selectProject, history, onClose]);

  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setActiveIndex(i => Math.min(i + 1, filtered.length - 1));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setActiveIndex(i => Math.max(i - 1, 0));
      } else if (e.key === 'Enter' && filtered[activeIndex]) {
        handleSelect(filtered[activeIndex].id);
      }
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, filtered, activeIndex, handleSelect]);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      role="presentation"
      onMouseDown={onClose}
    >
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-label="Search projects"
        onMouseDown={e => e.stopPropagation()}
      >
        <div className={styles.inputRow}>
          <span className={styles.searchIconWrap} aria-hidden="true">
            <SearchIcon />
          </span>
          <input
            ref={inputRef}
            className={styles.searchInput}
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search projects…"
            aria-label="Search query"
            autoComplete="off"
            spellCheck={false}
          />
          <button type="button" className={styles.escKbd} onClick={onClose} aria-label="Close search">
            Esc
          </button>
        </div>

        {filtered.length > 0 ? (
          <ul className={styles.results} role="listbox" aria-label="Project results">
            {filtered.map((project, idx) => (
              <li
                key={project.id}
                role="option"
                aria-selected={idx === activeIndex}
                className={`${styles.resultItem} ${idx === activeIndex ? styles.resultItemActive : ''}`}
                onMouseEnter={() => setActiveIndex(idx)}
                onClick={() => handleSelect(project.id)}
                onKeyDown={e => e.key === 'Enter' && handleSelect(project.id)}
                tabIndex={0}
              >
                <div className={styles.resultAvatar} aria-hidden="true">{getInitials(project.name)}</div>
                <div className={styles.resultMeta}>
                  <span className={styles.resultName}>{project.name}</span>
                  {project.owner_email && (
                    <span className={styles.resultOwner}>{project.owner_email}</span>
                  )}
                </div>
                <span className={styles.resultKey} aria-label={`Project key: ${project.project_key}`}>
                  {project.project_key}
                </span>
                <span className={styles.resultArrow} aria-hidden="true">
                  <ProjectIcon />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.empty}>No projects match &ldquo;{query}&rdquo;</p>
        )}

        <div className={styles.footer} aria-hidden="true">
          <span><kbd>↑↓</kbd> navigate</span>
          <span><kbd>↵</kbd> open</span>
          <span><kbd>Esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
};
