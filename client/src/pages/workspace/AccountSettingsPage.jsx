
import { useState } from 'react';
import {
  ShieldCheck,
  LockKeyhole,
  Eye,
  EyeOff,
  LogOut,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';

export default function AccountSettingsPage() {
  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });

  const [visible, setVisible] = useState({
    current: false,
    next: false,
    confirm: false
  });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  function updateField(event) {
    setForm(previous => ({
      ...previous,
      [event.target.name]: event.target.value
    }));
  }

  function toggleVisibility(field) {
    setVisible(previous => ({
      ...previous,
      [field]: !previous[field]
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (form.newPassword.length < 8) {
      setError('Your new password must contain at least 8 characters.');
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (form.currentPassword === form.newPassword) {
      setError('Your new password must be different from your current password.');
      return;
    }

    setBusy(true);

    try {
      await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: form.currentPassword,
          newPassword: form.newPassword
        })
      });

      setSuccess(true);
      setForm({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
      });
    } catch (err) {
      setError(err.message || 'Unable to change your password.');
    } finally {
      setBusy(false);
    }
  }

  function signInAgain() {
    localStorage.removeItem('tf_token');
    window.location.assign('/');
  }

  function PasswordField({
    label,
    name,
    field,
    value,
    placeholder
  }) {
    return (
      <label className="account-password-field">
        {label}

        <div className="account-password-input">
          <input
            type={visible[field] ? 'text' : 'password'}
            name={name}
            value={value}
            onChange={updateField}
            placeholder={placeholder}
            autoComplete="new-password"
            required
            maxLength={100}
          />

          <button
            type="button"
            onClick={() => toggleVisibility(field)}
            aria-label={visible[field] ? 'Hide password' : 'Show password'}
            title={visible[field] ? 'Hide password' : 'Show password'}
          >
            {visible[field] ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
      </label>
    );
  }

  return (
    <div className="account-settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PREFERENCES</p>
          <h1>Account Settings</h1>
          <p className="muted">
            Manage your personal account and security.
          </p>
        </div>
      </div>

      <div className="account-settings-layout">
        <aside className="panel account-settings-nav">
          <div className="account-settings-nav-item active">
            <ShieldCheck size={18} />
            <span>
              <b>Security</b>
              <small>Password and account access</small>
            </span>
          </div>

          <div className="account-settings-nav-item">
            <LockKeyhole size={18} />
            <span>
              <b>Account</b>
              <small>Personal information</small>
            </span>
            <small className="account-coming-soon">Next</small>
          </div>
        </aside>

        <section className="panel account-security-panel">
          <div className="account-security-heading">
            <div className="account-security-icon">
              <ShieldCheck size={22} />
            </div>

            <div>
              <h2>Password and security</h2>
              <p className="muted">
                Change your password to keep your account secure.
              </p>
            </div>
          </div>

          {success ? (
            <div className="account-password-success">
              <CheckCircle2 size={38} />

              <h3>Password changed successfully</h3>

              <p>
                Your password has been updated. Your previous login sessions
                are no longer valid. Sign in again using your new password.
              </p>

              <button
                type="button"
                className="btn btn-primary"
                onClick={signInAgain}
              >
                <LogOut size={16} />
                Sign in again
              </button>
            </div>
          ) : (
            <form className="form-stack account-password-form" onSubmit={handleSubmit}>
              {error && (
                <div className="account-settings-error" role="alert">
                  <AlertCircle size={17} />
                  {error}
                </div>
              )}

              <PasswordField
                label="Current password"
                name="currentPassword"
                field="current"
                value={form.currentPassword}
                placeholder="Enter your current password"
              />

              <div className="account-password-divider" />

              <PasswordField
                label="New password"
                name="newPassword"
                field="next"
                value={form.newPassword}
                placeholder="Enter your new password"
              />

              <p className="account-password-hint">
                Use at least 8 characters. Choose a password you haven't used
                before.
              </p>

              <PasswordField
                label="Confirm new password"
                name="confirmPassword"
                field="confirm"
                value={form.confirmPassword}
                placeholder="Enter your new password again"
              />

              <div className="account-password-actions">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={busy}
                >
                  {busy ? 'Updating password...' : 'Update password'}
                </button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
