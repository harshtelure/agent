import React, { useState } from 'react';
import { Button, Panel, FlexRow, Text, TextInput } from '@epam/uui';
import { useAuth } from '../../contexts';
import styles from './AuthModal.module.scss';

interface AuthModalProps {
  onClose: () => void;
  initialMode?: 'login' | 'signup';
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose, initialMode = 'login' }) => {
  const { login, signup } = useAuth();
  const [isLogin, setIsLogin] = useState(initialMode === 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      if (isLogin) {
        await login(email, password);
      } else {
        await signup(email, password, firstName, lastName);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Panel background='surface-main' cx={styles.authModal}>
      <form onSubmit={handleSubmit}>
        <FlexRow padding='24' vPadding='24' columnGap='12'>
          <div className={styles.formContainer}>
            <Text size='48' fontSize='24' cx={styles.title}>
              {isLogin ? 'Log In to Self-Service' : 'Sign Up for Self-Service'}
            </Text>

            {error && <div className={styles.error}>{error}</div>}

            {!isLogin && (
              <>
                <div className={styles.formField}>
                  <label>First Name *</label>
                  <TextInput
                    value={firstName}
                    onValueChange={setFirstName}
                    placeholder='Enter first name'
                    isRequired
                  />
                </div>
                <div className={styles.formField}>
                  <label>Last Name *</label>
                  <TextInput
                    value={lastName}
                    onValueChange={setLastName}
                    placeholder='Enter last name'
                    isRequired
                  />
                </div>
              </>
            )}

            <div className={styles.formField}>
              <label>Email *</label>
              <TextInput
                value={email}
                onValueChange={setEmail}
                placeholder='Enter email'
                type='email'
                isRequired
              />
            </div>

            <div className={styles.formField}>
              <label>Password *</label>
              <TextInput
                value={password}
                onValueChange={setPassword}
                placeholder='Enter password'
                type='password'
                isRequired
              />
            </div>

            <FlexRow columnGap='12'>
              <Button
                caption={isLogin ? 'Log In' : 'Sign Up'}
                onClick={handleSubmit}
                color='primary'
                isDisabled={isLoading}
              />
              <Button caption='Cancel' onClick={onClose} fill='outline' color='secondary' />
            </FlexRow>

            <div className={styles.toggle}>
              {isLogin ? (
                <Text>
                  Don't have an account?{' '}
                  <a onClick={() => setIsLogin(false)} className={styles.link}>
                    Sign Up
                  </a>
                </Text>
              ) : (
                <Text>
                  Already have an account?{' '}
                  <a onClick={() => setIsLogin(true)} className={styles.link}>
                    Log In
                  </a>
                </Text>
              )}
            </div>
          </div>
        </FlexRow>
      </form>
    </Panel>
  );
};
