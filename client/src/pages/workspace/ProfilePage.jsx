
import { useEffect, useRef, useState } from 'react';
import { api } from '../../services/api';
import {
  UserRound,
  MapPin,
  Globe,
  Save,
  Pencil,
  LoaderCircle,
  Camera,
  Upload,
  X
} from 'lucide-react';

const emptyProfile = {
  name: '',
  email: '',
  title: '',
  bio: '',
  location: '',
  website: '',
  avatarUrl: '',
  avatarColor: '#5b6ee1',
  createdAt: ''
};

export default function ProfilePage() {
  const [profile, setProfile] = useState(emptyProfile);
  const [form, setForm] = useState(emptyProfile);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [stats, setStats] = useState(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    async function loadProfile() {
      try {
        const data = await api('/profile/me');
        const loaded = { ...emptyProfile, ...data.profile };
        setProfile(loaded);
        setForm(loaded);
      } catch (err) {
        setError(err.message || 'Could not load profile.');
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, []);

  useEffect(() => {
    async function loadTaskStats() {
      try {
        const data = await api('/profile/task-stats');
        setStats(data.stats);
      } catch (err) {
        setStatsError(
          err.message || 'Could not load task statistics.'
        );
      } finally {
        setStatsLoading(false);
      }
    }

    loadTaskStats();
  }, []);

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  function updateField(event) {
    const { name, value } = event.target;
    setForm(current => ({ ...current, [name]: value }));
  }

  function startEditing() {
    setForm({ ...profile });
    setEditing(true);
    setError('');
    setSuccess('');
  }

  function cancelEditing() {
    setForm({ ...profile });
    setEditing(false);
    setSelectedFile(null);
    setPreview('');
    setError('');
  }

  function handleFileChange(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError('');
    setSuccess('');

    const allowedTypes = [
      'image/jpeg',
      'image/png',
      'image/webp'
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Please select a JPG, PNG, or WebP image.');
      event.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image size must be 5 MB or less.');
      event.target.value = '';
      return;
    }

    setSelectedFile(file);
    setPreview(URL.createObjectURL(file));
  }

  async function uploadAvatar() {
    if (!selectedFile || uploading) return;

    setUploading(true);
    setError('');
    setSuccess('');

    try {
      const formData = new FormData();
      formData.append('avatar', selectedFile);

      const data = await api('/profile/avatar', {
        method: 'POST',
        body: formData
      });

      const updated = {
        ...profile,
        avatarUrl: data.avatarUrl
      };

      setProfile(updated);
      setForm(current => ({
        ...current,
        avatarUrl: data.avatarUrl
      }));

      setSelectedFile(null);
      setPreview('');

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      setSuccess('Profile photo uploaded successfully.');
    } catch (err) {
      setError(err.message || 'Could not upload profile photo.');
    } finally {
      setUploading(false);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();

    if (!editing || saving) return;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const data = await api('/profile/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: form.name.trim(),
          title: form.title.trim(),
          bio: form.bio.trim(),
          location: form.location.trim(),
          website: form.website.trim(),
          avatarUrl: form.avatarUrl.trim()
        })
      });

      const updated = { ...emptyProfile, ...data.profile };
      setProfile(updated);
      setForm(updated);
      setEditing(false);
      setSuccess('Your profile has been updated.');
    } catch (err) {
      setError(err.message || 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div className="profile-loading">
        <LoaderCircle size={22} className="profile-spinner" />
        Loading your profile...
      </div>
    );
  }

  const initials = (profile.name || 'U')
    .trim()
    .split(/\s+/)
    .map(part => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const displayedAvatar = preview || profile.avatarUrl;

  const statCards = stats
    ? [
        {
          label: 'Total tasks',
          value: stats.totalTasks,
          className: 'total'
        },
        {
          label: 'Completed',
          value: stats.completedTasks,
          className: 'completed'
        },
        {
          label: 'In progress',
          value: stats.inProgressTasks,
          className: 'progress'
        },
        {
          label: 'Pending',
          value: stats.pendingTasks,
          className: 'pending'
        },
        {
          label: 'Overdue',
          value: stats.overdueTasks,
          className: 'overdue'
        },
        {
          label: 'Completion rate',
          value: `${stats.completionRate}%`,
          className: 'rate'
        }
      ]
    : [];

  return (
    <section className="profile-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">PERSONAL SPACE</p>
          <h1>My Profile</h1>
          <p className="muted">
            Manage your professional identity and personal information.
          </p>
        </div>

        {!editing && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={startEditing}
          >
            <Pencil size={15} />
            Edit profile
          </button>
        )}
      </div>

      {error && <div className="profile-alert error">{error}</div>}
      {success && <div className="profile-alert success">{success}</div>}

      <section className="profile-stats-section">
        <div className="profile-section-heading">
          <div>
            <h2>Work overview</h2>
            <p>Your task progress in this workspace.</p>
          </div>
        </div>

        {statsLoading ? (
          <div className="profile-stats-message">
            <LoaderCircle size={17} className="profile-spinner" />
            Loading task statistics...
          </div>
        ) : statsError ? (
          <div className="profile-alert error">{statsError}</div>
        ) : stats ? (
          <div className="profile-stats-grid">
            {statCards.map(card => (
              <article
                key={card.className}
                className={`profile-stat-card ${card.className}`}
              >
                <span>{card.label}</span>
                <strong>{card.value}</strong>
              </article>
            ))}
          </div>
        ) : null}
      </section>

      <div className="profile-layout">
        <section className="profile-card profile-identity">
          <div className="profile-cover" />

          <div className="profile-avatar-wrap">
            {displayedAvatar ? (
              <img
                className="profile-avatar"
                src={displayedAvatar}
                alt="Profile"
                onError={event => {
                  event.currentTarget.style.display = 'none';
                }}
              />
            ) : (
              <div
                className="profile-avatar profile-avatar-placeholder"
                style={{ background: profile.avatarColor }}
              >
                {initials}
              </div>
            )}
          </div>

          <div className="profile-identity-content">
            <h2>{profile.name}</h2>
            <p className="profile-title">
              {profile.title || 'Workspace member'}
            </p>

            {profile.location && (
              <p className="profile-meta">
                <MapPin size={14} />
                {profile.location}
              </p>
            )}

            <p className="profile-email">{profile.email}</p>

            {profile.website && (
              <a
                className="profile-website"
                href={profile.website}
                target="_blank"
                rel="noreferrer"
              >
                <Globe size={14} />
                {profile.website}
              </a>
            )}

            {editing && (
              <div className="profile-photo-upload">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleFileChange}
                  hidden
                />

                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Camera size={15} />
                  Choose photo
                </button>

                {selectedFile && (
                  <div className="profile-upload-actions">
                    <span className="profile-selected-file">
                      {selectedFile.name}
                    </span>

                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={uploadAvatar}
                      disabled={uploading}
                    >
                      {uploading ? (
                        <LoaderCircle
                          size={15}
                          className="profile-spinner"
                        />
                      ) : (
                        <Upload size={15} />
                      )}
                      {uploading ? 'Uploading...' : 'Upload photo'}
                    </button>

                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => {
                        setSelectedFile(null);
                        setPreview('');
                        if (fileInputRef.current) {
                          fileInputRef.current.value = '';
                        }
                      }}
                      disabled={uploading}
                      aria-label="Remove selected photo"
                    >
                      <X size={15} />
                    </button>
                  </div>
                )}

                <small>JPG, PNG or WebP. Maximum size: 5 MB.</small>
              </div>
            )}
          </div>
        </section>

        <section className="profile-card profile-details">
          <div className="profile-section-heading">
            <div>
              <h2>Personal information</h2>
              <p>Information visible on your TaskFlow profile.</p>
            </div>
            <UserRound size={20} />
          </div>

          <form onSubmit={saveProfile}>
            <fieldset
              disabled={!editing || saving}
              className="profile-edit-fieldset"
            >
              <div className="profile-form-grid">
                <label>
                  Full name
                  <input
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    minLength={2}
                    maxLength={80}
                    required
                  />
                </label>

                <label>
                  Email address
                  <input value={profile.email} disabled />
                </label>

                <label>
                  Professional title
                  <input
                    name="title"
                    value={form.title}
                    onChange={updateField}
                    maxLength={100}
                    placeholder="e.g. Software Developer"
                  />
                </label>

                <label>
                  Location
                  <input
                    name="location"
                    value={form.location}
                    onChange={updateField}
                    maxLength={120}
                    placeholder="e.g. Ahmedabad, India"
                  />
                </label>

                <label className="profile-full-width">
                  Website
                  <input
                    name="website"
                    type="url"
                    value={form.website}
                    onChange={updateField}
                    placeholder="https://yourwebsite.com"
                  />
                </label>

                <label className="profile-full-width">
                  About me
                  <textarea
                    name="bio"
                    value={form.bio}
                    onChange={updateField}
                    rows={5}
                    maxLength={500}
                    placeholder="Tell your team a little about yourself..."
                  />
                  <small>{form.bio.length}/500 characters</small>
                </label>
              </div>
            </fieldset>

            {editing && (
              <div className="profile-form-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={cancelEditing}
                  disabled={saving || uploading}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving || uploading}
                >
                  {saving ? (
                    <LoaderCircle size={15} className="profile-spinner" />
                  ) : (
                    <Save size={15} />
                  )}
                  {saving ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            )}
          </form>
        </section>
      </div>
    </section>
  );
}
