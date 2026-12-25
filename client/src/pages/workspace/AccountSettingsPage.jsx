
import { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserRound,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { api } from '../../services/api';
import AccountDeletionPanel from './AccountDeletionPanel';

function PasswordField({ label, name, value, visible, onChange, onToggle }) {
  return (
    <label className="account-password-field">
      {label}
      <div className="account-password-input">
        <input
          type={visible ? 'text' : 'password'}
          name={name}
          value={value}
          onChange={onChange}
          autoComplete="new-password"
          placeholder={`Enter ${label.toLowerCase()}`}
          required
          maxLength={100}
        />
        <button type="button" onClick={onToggle}>
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}

export default function AccountSettingsPage() {
  const [section, setSection] = useState('security');
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(true);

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

  useEffect(() => {
    api('/auth/me')
      .then(data => setUser(data.user))
      .catch(err => setError(err.message))
      .finally(() => setLoadingUser(false));
  }, []);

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
    setSuccess(false);

    if (form.newPassword.length < 8) {
      setError('New password must contain at least 8 characters.');
      return;
    }

    if (form.newPassword !== form.confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }

    if (form.currentPassword === form.newPassword) {
      setError('New password must differ from your current password.');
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
      setError(err.message || 'Unable to change password.');
    } finally {
      setBusy(false);
    }
  }

  function signInAgain() {
    localStorage.removeItem('tf_token');
    window.location.assign('/');
  }

  return (
    <div className="account-settings-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PREFERENCES</p>
          <h1>Account Settings</h1>
          <p className="muted">Manage your personal account and security.</p>
        </div>
      </div>

      <div className="account-settings-layout">
        <aside className="panel account-settings-nav">
          <button
            type="button"
            className={`account-settings-nav-item ${section === 'security' ? 'active' : ''}`}
            onClick={() => {
              setSection('security');
              setError('');
            }}
          >
            <ShieldCheck size={18} />
            <span>
              <b>Security</b>
              <small>Password and account access</small>
            </span>
          </button>

          <button
            type="button"
            className={`account-settings-nav-item ${section === 'account' ? 'active' : ''}`}
            onClick={() => {
              setSection('account');
              setError('');
            }}
          >
            <UserRound size={18} />
            <span>
              <b>Account</b>
              <small>Account information</small>
            </span>
          </button>
        </aside>

        <section className="panel account-security-panel">
          {section === 'account' ? (
            <>
              <div className="account-security-heading">
                <div className="account-security-icon">
                  <UserRound size={22} />
                </div>
                <div>
                  <h2>Account information</h2>
                  <p className="muted">Your registered account details.</p>
                </div>
              </div>

              {loadingUser ? (
                <p className="muted">Loading account information...</p>
              ) : user ? (
                <div className="account-info-list">
                  <div>
                    <span>Full name</span>
                    <strong>{user.name}</strong>
                  </div>
                  <div>
                    <span>Email address</span>
                    <strong>{user.email}</strong>
                  </div>
                  <div>
                    <span>Account ID</span>
                    <strong>{user.id}</strong>
                  </div>
                  <div>
                    <span>Joined TaskFlow</span>
                    <strong>
                      {user.createdAt
                        ? new Date(user.createdAt).toLocaleDateString()
                        : 'Not available'}
                    </strong>
                  </div>
                </div>
              ) : (
                <p className="muted">Unable to load account information.</p>
              )}

              <p className="account-password-hint">
                To update your name, profile photo, bio or other personal
                details, use the Profile page.
              </p>

              <AccountDeletionPanel />
            </>
          ) : (
            <>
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
                    Your previous login sessions are no longer valid.
                    Sign in again using your new password.
                  </p>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={signInAgain}
                  >
                    Sign in again
                  </button>
                </div>
              ) : (
                <form
                  className="form-stack account-password-form"
                  onSubmit={handleSubmit}
                >
                  {error && (
                    <div className="account-settings-error" role="alert">
                      <AlertCircle size={17} />
                      {error}
                    </div>
                  )}

                  <PasswordField
                    label="Current password"
                    name="currentPassword"
                    value={form.currentPassword}
                    visible={visible.current}
                    onChange={updateField}
                    onToggle={() => toggleVisibility('current')}
                  />

                  <div className="account-password-divider" />

                  <PasswordField
                    label="New password"
                    name="newPassword"
                    value={form.newPassword}
                    visible={visible.next}
                    onChange={updateField}
                    onToggle={() => toggleVisibility('next')}
                  />

                  <p className="account-password-hint">
                    Use at least 8 characters and choose a password you
                    haven't used before.
                  </p>

                  <PasswordField
                    label="Confirm new password"
                    name="confirmPassword"
                    value={form.confirmPassword}
                    visible={visible.confirm}
                    onChange={updateField}
                    onToggle={() => toggleVisibility('confirm')}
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
            </>
          )}
        </section>
      </div>
    </div>
  );
}
