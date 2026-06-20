import React from 'react';
import styles from './ResponseCard.module.scss';

interface ResponseCardProps {
    message: string;
}

const ResponseCard: React.FC<ResponseCardProps> = ({ message }) => (
    <div className={styles.responseCard}>
        <h1 className={styles.responseTitle}>Hello!</h1>
        <p className={styles.responseMessage}>{message}</p>
    </div>
);

export { ResponseCard };
