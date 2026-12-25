
import { useState } from 'react';
import { CheckSquare, ArrowLeft } from 'lucide-react';
import { api } from '../../services/api';

export function ForgotPasswordPage({ onBack }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const data = await api('/auth/forgot-password', {
        method: 'POST',
        body: JSON.stringify({ email })
      });

      setSuccess(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={17} /> Back to sign in
      </button>

      <section className="auth-card">
        <span className="auth-logo"><CheckSquare size={27} /></span>
        <p className="eyebrow">ACCOUNT RECOVERY</p>
        <h1>Forgot your password?</h1>
        <p className="auth-sub">
          Enter your account email and we'll send you a password reset link.
        </p>

        {error && <div className="error-banner">{error}</div>}
        {success && (
          <div className="success-banner">{success}</div>
        )}

        <form className="form-stack" onSubmit={handleSubmit}>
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

          <button className="btn btn-primary btn-full" disabled={busy}>
            {busy ? 'Sending…' : 'Send reset link'}
          </button>
        </form>
      </section>
    </div>
  );
}

export function ResetPasswordPage({ onBack }) {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const token = new URLSearchParams(window.location.search).get('token');

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);

    try {
      await api('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token, password })
      });

      setSuccess(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <button className="auth-back" onClick={onBack}>
        <ArrowLeft size={17} /> Back to sign in
      </button>

      <section className="auth-card">
        <span className="auth-logo"><CheckSquare size={27} /></span>
        <p className="eyebrow">ACCOUNT RECOVERY</p>

        {success ? (
          <>
            <h1>Password updated</h1>
            <p className="auth-sub">
              Your password has been changed successfully. You can now sign in.
            </p>
            <button className="btn btn-primary btn-full" onClick={onBack}>
              Back to sign in
            </button>
          </>
        ) : (
          <>
            <h1>Create a new password</h1>
            <p className="auth-sub">
              Choose a strong password with at least 8 characters.
            </p>

            {error && <div className="error-banner">{error}</div>}

            {!token ? (
              <div className="error-banner">
                This reset link is missing or invalid. Request a new one.
              </div>
            ) : (
              <form className="form-stack" onSubmit={handleSubmit}>
                <label>
                  New password
                  <input
                    type="password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    minLength="8"
                    maxLength="100"
                    required
                  />
                </label>

                <label>
                  Confirm new password
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={event => setConfirmPassword(event.target.value)}
                    minLength="8"
                    maxLength="100"
                    required
                  />
                </label>

                <button className="btn btn-primary btn-full" disabled={busy}>
                  {busy ? 'Updating…' : 'Reset password'}
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
