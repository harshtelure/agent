import React, { useState } from 'react';
import { useHistory, useLocation } from 'react-router-dom';
import { useAuth, useAppMode } from '../../contexts';
import styles from './AuthPage.module.scss';

export const AuthPage: React.FC = () => {
  const history = useHistory();
  const location = useLocation();
  const { login, signup } = useAuth();
  const { isSelfService } = useAppMode();

  // Determine if we're on login or signup page
  const isLogin = location.pathname === '/login';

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
      // Redirect to home page after successful auth
      history.push('/');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setIsLoading(false);
    }
  };

  const switchMode = () => {
    setError('');
    setEmail('');
    setPassword('');
    setFirstName('');
    setLastName('');
    history.push(isLogin ? '/signup' : '/login');
  };

  return (
    <div className={styles.authPage}>
      <div className={styles.authContainer}>
        <div className={styles.logoSection}>
          <div className={styles.logo} onClick={() => history.push('/')}>
            <svg viewBox='0 0 32 32' fill='none' xmlns='http://www.w3.org/2000/svg'>
              <rect
                x='2'
                y='2'
                width='28'
                height='28'
                rx='8'
                fill='rgba(255,255,255,0.15)'
                stroke='rgba(255,255,255,0.4)'
                strokeWidth='1.5'
              />
              <text
                x='16'
                y='22'
                textAnchor='middle'
                fontSize='16'
                fontWeight='700'
                fontFamily='Inter, sans-serif'
                fill='white'
              >
                S
              </text>
            </svg>
          </div>
          <h1 className={styles.appName}>Self-Service</h1>
          <p className={styles.tagline}>ChatOps Agent</p>
        </div>

        <div className={styles.formSection}>
          <h2 className={styles.title}>{isLogin ? 'Welcome Back' : 'Create Account'}</h2>
          <p className={styles.subtitle}>
            {isLogin
              ? 'Sign in to access your ChatOps workspace'
              : 'Get started with your AI-powered self-service platform'}
          </p>

          <form onSubmit={handleSubmit} className={styles.form}>
            {error && <div className={styles.error}>{error}</div>}

            {!isLogin && (
              <div className={styles.nameFields}>
                <div className={styles.formField}>
                  <label>First Name *</label>
                  <input
                    type='text'
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    required
                    placeholder='John'
                  />
                </div>
                <div className={styles.formField}>
                  <label>Last Name *</label>
                  <input
                    type='text'
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                    required
                    placeholder='Doe'
                  />
                </div>
              </div>
            )}

            <div className={styles.formField}>
              <label>Email Address *</label>
              <input
                type='email'
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                placeholder='you@example.com'
              />
            </div>

            <div className={styles.formField}>
              <label>Password *</label>
              <input
                type='password'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                placeholder='••••••••'
                minLength={6}
              />
            </div>

            <button type='submit' className={styles.submitBtn} disabled={isLoading}>
              {isLoading ? 'Please wait...' : isLogin ? 'Sign In' : 'Create Account'}
            </button>

            <div className={styles.divider}>
              <span>or</span>
            </div>

            <div className={styles.switchMode}>
              {isLogin ? (
                <p>
                  Don't have an account?{' '}
                  <button type='button' onClick={switchMode} className={styles.link}>
                    Sign Up
                  </button>
                </p>
              ) : (
                <p>
                  Already have an account?{' '}
                  <button type='button' onClick={switchMode} className={styles.link}>
                    Sign In
                  </button>
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
