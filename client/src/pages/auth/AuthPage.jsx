
import { useState } from 'react';
import { CheckSquare, ArrowLeft, Eye, EyeOff } from 'lucide-react';

function PasswordInput({ value, onChange, placeholder, minLength }) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="auth-password-field">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        minLength={minLength}
        required
      />

      <button
        type="button"
        className="auth-password-toggle"
        onClick={() => setVisible(current => !current)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        title={visible ? 'Hide password' : 'Show password'}
      >
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

export default function AuthPage({
  mode,
  onMode,
  onSubmit,
  onBack,
  onForgotPassword,
  onReactivate,
  error,
  busy
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showReactivate, setShowReactivate] = useState(false);
  const [reactivateEmail, setReactivateEmail] = useState('');
  const [reactivatePassword, setReactivatePassword] = useState('');
  const [reactivateError, setReactivateError] = useState('');
  const [reactivateBusy, setReactivateBusy] = useState(false);

  async function handleReactivate(event) {
    event.preventDefault();
    setReactivateError('');

    if (!reactivateEmail.trim() || !reactivatePassword) {
      setReactivateError('Enter your email and password.');
      return;
    }

    if (!onReactivate) {
      setReactivateError('Reactivation is not connected yet.');
      return;
    }

    try {
      setReactivateBusy(true);
      await onReactivate({
        email: reactivateEmail.trim(),
        password: reactivatePassword
      });
    } catch (err) {
      setReactivateError(err.message || 'Could not reactivate your account.');
    } finally {
      setReactivateBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={17} /> Back to website
      </button>

      <section className="auth-card">
        <span className="auth-logo"><CheckSquare size={27} /></span>
        <p className="eyebrow">YOUR WORK, IN GOOD ORDER</p>

        <h1>
          {showReactivate
            ? 'Reactivate your account'
            : mode === 'signup'
              ? 'Create your workspace'
              : 'Welcome back'}
        </h1>

        <p className="auth-sub">
          {showReactivate
            ? 'Sign in with your email and password to restore your account.'
            : mode === 'signup'
              ? 'Start bringing your projects into focus.'
              : 'Sign in to continue to your workspace.'}
        </p>

        {error && !showReactivate && (
          <div className="error-banner">{error}</div>
        )}

        {showReactivate ? (
          <form className="form-stack" onSubmit={handleReactivate}>
            {reactivateError && (
              <div className="error-banner">{reactivateError}</div>
            )}

            <label>
              Email address
              <input
                type="email"
                value={reactivateEmail}
                onChange={event => setReactivateEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </label>

            <label>
              Password
              <PasswordInput
                value={reactivatePassword}
                onChange={event => setReactivatePassword(event.target.value)}
                placeholder="Your password"
              />
            </label>

            <button
              className="btn btn-primary btn-full"
              disabled={reactivateBusy}
            >
              {reactivateBusy ? 'Reactivating…' : 'Reactivate account'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowReactivate(false);
                setReactivateError('');
              }}
              style={{
                border: 0,
                background: 'none',
                color: '#5e59d5',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              Back to sign in
            </button>
          </form>
        ) : (
          <>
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
                <PasswordInput
                  value={password}
                  onChange={event => setPassword(event.target.value)}
                  placeholder="At least 8 characters"
                  minLength={8}
                />
              </label>

              {mode === 'login' && (
                <div style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 12
                }}>
                  <button
                    type="button"
                    onClick={onForgotPassword}
                    style={linkStyle}
                  >
                    Forgot password?
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setReactivateEmail(email);
                      setShowReactivate(true);
                    }}
                    style={linkStyle}
                  >
                    Reactivate account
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
          </>
        )}
      </section>
    </div>
  );
}

const linkStyle = {
  border: 0,
  background: 'none',
  color: '#5e59d5',
  fontSize: 12,
  fontWeight: 700,
  cursor: 'pointer',
  padding: 0
};
