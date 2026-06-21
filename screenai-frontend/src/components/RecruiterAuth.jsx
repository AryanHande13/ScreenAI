import React, { useState } from 'react';
import { authService } from '../services/api';
import { Lock, Mail, User, ShieldAlert } from 'lucide-react';

export default function RecruiterAuth({ onAuthSuccess }) {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        const data = await authService.login(email, password);
        onAuthSuccess(data.name);
      } else {
        const data = await authService.register(name, email, password);
        onAuthSuccess(data.name);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <div className="glass-panel" style={styles.card}>
        <div style={styles.header}>
          <div style={styles.logoContainer}>
            <span style={styles.logoText}>Screen</span>
            <span style={styles.logoHighlight}>AI</span>
          </div>
          <p style={styles.subtext}>
            {isLogin ? 'Sign in to access recruiter dashboard' : 'Create an account to start screening candidates'}
          </p>
        </div>

        {error && (
          <div style={styles.errorAlert}>
            <ShieldAlert size={18} />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={styles.form}>
          {!isLogin && (
            <div className="form-group">
              <label>Full Name</label>
              <div style={styles.inputWrapper}>
                <User size={18} style={styles.inputIcon} />
                <input
                  type="text"
                  className="form-control"
                  style={styles.input}
                  placeholder="John Doe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Email Address</label>
            <div style={styles.inputWrapper}>
              <Mail size={18} style={styles.inputIcon} />
              <input
                type="email"
                className="form-control"
                style={styles.input}
                placeholder="recruiter@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label>Password</label>
            <div style={styles.inputWrapper}>
              <Lock size={18} style={styles.inputIcon} />
              <input
                type="password"
                className="form-control"
                style={styles.input}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary" style={styles.submitBtn} disabled={loading}>
            {loading ? 'Authenticating...' : isLogin ? 'Sign In' : 'Create Recruiter Account'}
          </button>
        </form>

        <div style={styles.toggleText}>
          {isLogin ? "Don't have a recruiter account? " : 'Already registered? '}
          <span style={styles.toggleLink} onClick={() => setIsLogin(!isLogin)}>
            {isLogin ? 'Sign Up' : 'Log In'}
          </span>
        </div>
      </div>
    </div>
  );
}

const styles = {
  container: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: '100vh',
    padding: '20px',
  },
  card: {
    width: '100%',
    maxWidth: '440px',
    padding: '32px',
  },
  header: {
    textAlign: 'center',
    marginBottom: '24px',
  },
  logoContainer: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    fontSize: '28px',
    fontWeight: '700',
    marginBottom: '8px',
  },
  logoText: {
    color: '#FFFFFF',
  },
  logoHighlight: {
    color: 'var(--primary)',
    background: 'rgba(79, 70, 229, 0.15)',
    padding: '2px 8px',
    borderRadius: '6px',
    fontSize: '24px',
  },
  subtext: {
    color: 'var(--text-secondary)',
    fontSize: '14px',
  },
  errorAlert: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    padding: '12px',
    background: 'rgba(239, 68, 68, 0.1)',
    border: '1px solid rgba(239, 68, 68, 0.2)',
    borderRadius: '8px',
    color: 'var(--danger)',
    fontSize: '13px',
    marginBottom: '20px',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
  },
  inputWrapper: {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  },
  inputIcon: {
    position: 'absolute',
    left: '12px',
    color: 'var(--text-secondary)',
  },
  input: {
    paddingLeft: '40px',
  },
  submitBtn: {
    width: '100%',
    marginTop: '10px',
    padding: '12px',
    fontSize: '15px',
  },
  toggleText: {
    textAlign: 'center',
    marginTop: '20px',
    fontSize: '13px',
    color: 'var(--text-secondary)',
  },
  toggleLink: {
    color: 'var(--primary)',
    fontWeight: '600',
    cursor: 'pointer',
  },
};
