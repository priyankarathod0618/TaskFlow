
import { useState } from 'react';
import {
  AlertTriangle,
  PauseCircle,
  Trash2,
  Eye,
  EyeOff
} from 'lucide-react';
import { api } from '../../services/api';

function PasswordField({
  label,
  value,
  onChange,
  visible,
  onToggle,
  autoComplete = 'current-password'
}) {
  return (
    <label className="account-password-field">
      <span>{label}</span>
      <div className="account-password-input-wrap">
        <input
          type={visible ? 'text' : 'password'}
          value={value}
          onChange={onChange}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          className="account-password-toggle"
          onClick={onToggle}
          aria-label={visible ? 'Hide password' : 'Show password'}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}

export default function AccountDeletionPanel() {
  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [deactivateConfirm, setDeactivateConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmPassword, setDeleteConfirmPassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

  const [showDeactivatePassword, setShowDeactivatePassword] = useState(false);
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [showDeletePassword, setShowDeletePassword] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const [deactivateError, setDeactivateError] = useState('');
  const [deleteError, setDeleteError] = useState('');

  const [deactivating, setDeactivating] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function signOut() {
    localStorage.removeItem('tf_token');
    localStorage.removeItem('tf_workspace_id');
    window.location.assign('/');
  }

  async function handleDeactivate(event) {
    event.preventDefault();
    setDeactivateError('');

    if (deactivatePassword !== deactivateConfirm) {
      setDeactivateError('Both password fields must match.');
      return;
    }

    if (!window.confirm(
      'Your account will be temporarily deactivated. You can reactivate it later by signing in again. Continue?'
    )) return;

    setDeactivating(true);

    try {
      await api('/auth/deactivate', {
        method: 'POST',
        body: JSON.stringify({
          password: deactivatePassword,
          confirmPassword: deactivateConfirm
        })
      });

      signOut();
    } catch (err) {
      setDeactivateError(err.message || 'Account deactivation failed.');
    } finally {
      setDeactivating(false);
    }
  }

  async function handleDelete(event) {
    event.preventDefault();
    setDeleteError('');

    if (deletePassword !== deleteConfirmPassword) {
      setDeleteError('Both password fields must match.');
      return;
    }

    if (deleteConfirmation !== 'DELETE') {
      setDeleteError('Type DELETE exactly to confirm.');
      return;
    }

    if (!window.confirm(
      'This action is permanent and cannot be undone. Are you absolutely sure you want to delete your TaskFlow account?'
    )) return;

    setDeleting(true);

    try {
      await api('/auth/account', {
        method: 'DELETE',
        body: JSON.stringify({
          password: deletePassword,
          confirmPassword: deleteConfirmPassword,
          confirmation: deleteConfirmation
        })
      });

      signOut();
    } catch (err) {
      setDeleteError(err.message || 'Account deletion failed.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="account-danger-settings">

      <section className="account-security-panel account-danger-panel account-deactivate-card">
        <div className="account-security-heading">
          <div className="account-security-icon">
            <PauseCircle size={19} />
          </div>
          <div>
            <h2>Deactivate account</h2>
            <p>Take a temporary break from TaskFlow.</p>
          </div>
        </div>

        <div className="account-danger-warning">
          <AlertTriangle size={17} />
          <p>
            Your account will become inaccessible, but your existing data
            will be preserved. You can reactivate it later by signing in again.
          </p>
        </div>

        <form className="account-password-form" onSubmit={handleDeactivate}>
          <div className="account-password-grid">
            <PasswordField
              label="Current password"
              value={deactivatePassword}
              onChange={e => setDeactivatePassword(e.target.value)}
              visible={showDeactivatePassword}
              onToggle={() => setShowDeactivatePassword(v => !v)}
            />

            <PasswordField
              label="Confirm password"
              value={deactivateConfirm}
              onChange={e => setDeactivateConfirm(e.target.value)}
              visible={showDeactivateConfirm}
              onToggle={() => setShowDeactivateConfirm(v => !v)}
            />
          </div>

          {deactivateError && (
            <p className="account-settings-error">{deactivateError}</p>
          )}

          <div className="account-danger-actions">
            <button
              type="submit"
              className="account-danger-button account-deactivate-button"
              disabled={
                deactivating ||
                !deactivatePassword ||
                !deactivateConfirm ||
                deactivatePassword !== deactivateConfirm
              }
            >
              {deactivating ? 'Deactivating...' : 'Deactivate account'}
            </button>
          </div>
        </form>
      </section>

      <section className="account-security-panel account-danger-panel account-delete-card">
        <div className="account-security-heading">
          <div className="account-security-icon account-delete-icon">
            <Trash2 size={19} />
          </div>
          <div>
            <h2>Delete account permanently</h2>
            <p>Remove your TaskFlow account and personal data.</p>
          </div>
        </div>

        <div className="account-danger-warning account-delete-warning">
          <AlertTriangle size={17} />
          <p>
            This action cannot be undone. Your personal account and personal
            workspace data will be deleted. Shared workspace data will be
            retained. If you own a workspace with other members, transfer
            ownership first.
          </p>
        </div>

        <form className="account-password-form" onSubmit={handleDelete}>
          <div className="account-password-grid">
            <PasswordField
              label="Current password"
              value={deletePassword}
              onChange={e => setDeletePassword(e.target.value)}
              visible={showDeletePassword}
              onToggle={() => setShowDeletePassword(v => !v)}
            />

            <PasswordField
              label="Confirm password"
              value={deleteConfirmPassword}
              onChange={e => setDeleteConfirmPassword(e.target.value)}
              visible={showDeleteConfirm}
              onToggle={() => setShowDeleteConfirm(v => !v)}
            />
          </div>

          <label className="account-password-field account-delete-confirm-field">
            <span>Type DELETE to confirm</span>
            <input
              value={deleteConfirmation}
              onChange={e => setDeleteConfirmation(e.target.value)}
              autoComplete="off"
              placeholder="DELETE"
              required
            />
          </label>

          {deleteError && (
            <p className="account-settings-error">{deleteError}</p>
          )}

          <div className="account-danger-actions">
            <button
              type="submit"
              className="account-danger-button account-permanent-delete-button"
              disabled={
                deleting ||
                !deletePassword ||
                !deleteConfirmPassword ||
                deletePassword !== deleteConfirmPassword ||
                deleteConfirmation !== 'DELETE'
              }
            >
              {deleting ? 'Deleting account...' : 'Permanently delete account'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
