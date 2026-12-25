
import { useState } from 'react';
import { CheckSquare, ArrowLeft } from 'lucide-react';

export default function AuthPage({
  mode,
  onMode,
  onSubmit,
  onBack,
  onForgotPassword,
  error,
  busy
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  return (
    <div className="auth-screen">
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={17} /> Back to website
      </button>

      <section className="auth-card">
        <span className="auth-logo"><CheckSquare size={27} /></span>
        <p className="eyebrow">YOUR WORK, IN GOOD ORDER</p>

        <h1>{mode === 'signup' ? 'Create your workspace' : 'Welcome back'}</h1>
        <p className="auth-sub">
          {mode === 'signup'
            ? 'Start bringing your projects into focus.'
            : 'Sign in to continue to your workspace.'}
        </p>

        {error && <div className="error-banner">{error}</div>}

        <form
          className="form-stack"
          onSubmit={event => {
            event.preventDefault();
            onSubmit({ name, email, password });
          }}
        >
          {mode === 'signup' && (
            <label>
              Full name
              <input
                value={name}
                onChange={event => setName(event.target.value)}
                placeholder="Your name"
                required
              />
            </label>
          )}

          <label>
            Email address
            <input
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={event => setPassword(event.target.value)}
              placeholder="At least 8 characters"
              minLength="8"
              required
            />
          </label>

          {mode === 'login' && (
            <div style={{ textAlign: 'right' }}>
              <button
                type="button"
                onClick={onForgotPassword}
                style={{
                  border: 0,
                  background: 'none',
                  color: '#5e59d5',
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: 'pointer'
                }}
              >
                Forgot password?
              </button>
            </div>
          )}

          <button className="btn btn-primary btn-full" disabled={busy}>
            {busy
              ? 'Please wait…'
              : mode === 'signup'
                ? 'Create account'
                : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {mode === 'signup'
            ? 'Already have an account?'
            : 'New to TaskFlow?'}
          <button onClick={() => onMode(mode === 'signup' ? 'login' : 'signup')}>
            {mode === 'signup' ? 'Sign in' : 'Create an account'}
          </button>
        </p>
      </section>
    </div>
  );
}
