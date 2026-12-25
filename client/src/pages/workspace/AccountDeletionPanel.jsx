
import { useState } from 'react';
import { AlertTriangle, PauseCircle, Trash2 } from 'lucide-react';
import { api } from '../../services/api';

export default function AccountDeletionPanel() {
  const [deactivatePassword, setDeactivatePassword] = useState('');
  const [deactivateConfirm, setDeactivateConfirm] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteConfirmPassword, setDeleteConfirmPassword] = useState('');
  const [deleteConfirmation, setDeleteConfirmation] = useState('');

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
    )) {
      return;
    }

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
    )) {
      return;
    }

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
    <>
      <section className="account-security-panel account-danger-panel">
        <div className="account-security-heading">
          <div className="account-security-icon">
            <PauseCircle size={20} />
          </div>
          <div>
            <h2>Deactivate account</h2>
            <p>Temporarily disable your TaskFlow account.</p>
          </div>
        </div>

        <p className="account-danger-warning">
          Your account will become inaccessible and your existing data
          will be preserved. You can reactivate your account later
          using your email and password.
        </p>

        <form className="account-password-form" onSubmit={handleDeactivate}>
          <label className="account-password-field">
            <span>Current password</span>
            <input
              type="password"
              value={deactivatePassword}
              onChange={event => setDeactivatePassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label className="account-password-field">
            <span>Confirm password</span>
            <input
              type="password"
              value={deactivateConfirm}
              onChange={event => setDeactivateConfirm(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          {deactivateError && (
            <p className="account-settings-error">{deactivateError}</p>
          )}

          <button
            type="submit"
            className="account-danger-button"
            disabled={
              deactivating ||
              !deactivatePassword ||
              !deactivateConfirm ||
              deactivatePassword !== deactivateConfirm
            }
          >
            {deactivating ? 'Deactivating...' : 'Deactivate account'}
          </button>
        </form>
      </section>

      <section className="account-security-panel account-danger-panel">
        <div className="account-security-heading">
          <div className="account-security-icon">
            <Trash2 size={20} />
          </div>
          <div>
            <h2>Delete account</h2>
            <p>Permanently delete your TaskFlow account.</p>
          </div>
        </div>

        <p className="account-danger-warning">
          This action cannot be undone. Your personal account and personal
          workspace data will be deleted. Shared workspace data will be
          retained. If you own a workspace with other members, transfer
          ownership first.
        </p>

        <form className="account-password-form" onSubmit={handleDelete}>
          <label className="account-password-field">
            <span>Current password</span>
            <input
              type="password"
              value={deletePassword}
              onChange={event => setDeletePassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label className="account-password-field">
            <span>Confirm password</span>
            <input
              type="password"
              value={deleteConfirmPassword}
              onChange={event => setDeleteConfirmPassword(event.target.value)}
              autoComplete="current-password"
              required
            />
          </label>

          <label className="account-password-field">
            <span>Type DELETE to confirm</span>
            <input
              value={deleteConfirmation}
              onChange={event => setDeleteConfirmation(event.target.value)}
              autoComplete="off"
              required
            />
          </label>

          {deleteError && (
            <p className="account-settings-error">{deleteError}</p>
          )}

          <button
            type="submit"
            className="account-danger-button"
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
        </form>
      </section>
    </>
  );
}
