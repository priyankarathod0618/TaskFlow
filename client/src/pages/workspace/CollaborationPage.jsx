
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Send,
  Users,
  RefreshCw,
  AtSign,
  Activity,
  Paperclip,
  X
} from 'lucide-react';

import Avatar from '../../components/common/Avatar';
import { api } from '../../services/api';
import { shortDate } from '../../utils/format';

const MAX_FILES = 5;
const MAX_FILE_SIZE = 5 * 1024 * 1024;

const ALLOWED_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp'
];

function getMentionQuery(value) {
  const match = value.match(/(?:^|\s)@([^\s@]*)$/);
  return match ? match[1].toLowerCase() : null;
}

export default function CollaborationPage({ workspaceRole }) {
  const [messages, setMessages] = useState([]);
  const [activities, setActivities] = useState([]);
  const [members, setMembers] = useState([]);
  const [body, setBody] = useState('');
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [mentionQuery, setMentionQuery] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fileInputRef = useRef(null);
  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);

  const canPost = workspaceRole !== 'viewer';

  useEffect(() => {
    const nextPreviews = selectedFiles.map(file => ({
      file,
      url: URL.createObjectURL(file)
    }));

    setPreviews(nextPreviews);

    return () => {
      nextPreviews.forEach(item => URL.revokeObjectURL(item.url));
    };
  }, [selectedFiles]);

  async function loadConversation(showLoading = false) {
    if (showLoading) setLoading(true);
    else setRefreshing(true);

    try {
      const [messageData, memberData, activityData] = await Promise.all([
        api('/collaboration/messages'),
        api('/members'),
        api('/activity')
      ]);

      setMessages(messageData.messages || []);
      setMembers(memberData.members || []);
      setActivities(activityData.activity || []);
      setError('');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadConversation(true);

    const interval = window.setInterval(() => {
      loadConversation(false);
    }, 15000);

    return () => window.clearInterval(interval);
  }, []);

  const mentionCandidates = useMemo(() => {
    if (mentionQuery === null) return [];

    return members
      .filter(member => {
        const name = (member.name || '').toLowerCase();
        const email = (member.email || '').toLowerCase();

        return name.includes(mentionQuery) ||
          email.includes(mentionQuery);
      })
      .slice(0, 6);
  }, [members, mentionQuery]);

  function changeBody(value) {
    setBody(value);
    setMentionQuery(getMentionQuery(value));
  }

  function insertMention(member) {
    setBody(value =>
      value.replace(/(?:^|\s)@([^\s@]*)$/, match => {
        const prefix = match.startsWith(' ') ? ' ' : '';
        return `${prefix}@${member.email} `;
      })
    );

    setMentionQuery(null);
    composerRef.current?.focus({ preventScroll: true });
  }

  function handleComposerKeyDown(event) {
    if (
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();

      if (
        !sending &&
        (body.trim() || selectedFiles.length > 0)
      ) {
        event.currentTarget.form?.requestSubmit();
      }
    }
  }

  function handleFileSelection(event) {
    const incoming = Array.from(event.target.files || []);
    event.target.value = '';

    if (!incoming.length) return;

    const validFiles = [];

    for (const file of incoming) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setError(`${file.name}: Only JPG, PNG and WebP images are allowed.`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        setError(`${file.name}: Image must be smaller than 5 MB.`);
        continue;
      }

      validFiles.push(file);
    }

    setSelectedFiles(current => {
      const remaining = MAX_FILES - current.length;

      if (validFiles.length > remaining) {
        setError(`You can attach a maximum of ${MAX_FILES} images.`);
      }

      return [...current, ...validFiles.slice(0, remaining)];
    });
  }

  function removeSelectedFile(index) {
    setSelectedFiles(current =>
      current.filter((_, fileIndex) => fileIndex !== index)
    );
  }

  async function sendMessage(event) {
    event.preventDefault();

    if ((!body.trim() && selectedFiles.length === 0) || sending) {
      return;
    }

    setSending(true);
    setError('');

    try {
      const formData = new FormData();

      formData.append('body', body.trim());

      selectedFiles.forEach(file => {
        formData.append('attachments', file);
      });

      const data = await api('/collaboration/messages', {
        method: 'POST',
        body: formData
      });

      setMessages(current => [...current, data.message]);
      setBody('');
      setSelectedFiles([]);
      setMentionQuery(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }

      // Restore the cursor without scrolling the page.
      requestAnimationFrame(() => {
        composerRef.current?.focus({ preventScroll: true });
      });
    } catch (e) {
      setError(e.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="collaboration-page">
      <div className="page-heading">
        <div>
          <p className="eyebrow">TEAM DISCUSSION</p>
          <h1>Collaboration</h1>
          <p className="muted">
            Share updates, ask questions and keep your workspace
            conversation in one place.
          </p>
        </div>

        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => loadConversation(false)}
          disabled={refreshing}
        >
          <RefreshCw
            size={15}
            className={refreshing ? 'spin' : ''}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div className="error-banner">
          {error}
          <button
            type="button"
            onClick={() => setError('')}
            aria-label="Dismiss error"
          >
            <X size={14} />
          </button>
        </div>
      )}

      <div className="collaboration-grid">
        <section className="panel collaboration-chat">
          <div className="collaboration-panel-head">
            <div className="collaboration-panel-icon">
              <MessageSquare size={18} />
            </div>

            <div>
              <h2>Workspace chat</h2>
              <p>
                {members.length} workspace members · refreshes every
                15 seconds
              </p>
            </div>

            <span className="collaboration-live">
              <i /> Shared
            </span>
          </div>

          <div className="collaboration-messages">
            {loading ? (
              <div className="empty-state">
                Loading conversation…
              </div>
            ) : messages.length ? (
              messages.map(message => (
                <article className="chat-message" key={message._id}>
                  <Avatar
                    name={message.author?.name || 'Team member'}
                  />

                  <div className="chat-message-content">
                    <div className="chat-message-meta">
                      <b>
                        {message.author?.name || 'Team member'}
                      </b>

                      <span>
                        {new Date(message.createdAt).toLocaleString()}
                      </span>
                    </div>

                    {message.body && <p>{message.body}</p>}

                    {message.attachments?.length > 0 && (
                      <div className="chat-attachment-grid">
                        {message.attachments.map(attachment => (
                          <a
                            className="chat-attachment"
                            key={attachment._id || attachment.publicId}
                            href={attachment.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            title={`Open ${attachment.name}`}
                          >
                            <img
                              src={attachment.url}
                              alt={attachment.name || 'Chat attachment'}
                              loading="lazy"
                            />
                          </a>
                        ))}
                      </div>
                    )}

                    {message.mentions?.length > 0 && (
                      <div className="chat-mentions">
                        <AtSign size={12} />
                        {message.mentions
                          .map(person => person.name)
                          .join(', ')}
                      </div>
                    )}
                  </div>
                </article>
              ))
            ) : (
              <div className="empty-state">
                <MessageSquare size={28} />
                <b>Start the conversation</b>
                <p>
                  Post the first message for your workspace.
                </p>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {canPost ? (
            <form
              className="collaboration-composer"
              onSubmit={sendMessage}
            >
              {mentionCandidates.length > 0 && (
                <div className="mention-suggestions">
                  <span className="mention-suggestions-label">
                    Mention a teammate
                  </span>

                  {mentionCandidates.map(member => (
                    <button
                      type="button"
                      key={member._id}
                      onClick={() => insertMention(member)}
                    >
                      <Avatar name={member.name} size="sm" />

                      <span>
                        <b>{member.name}</b>
                        <small>{member.email}</small>
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <textarea
                ref={composerRef}
                value={body}
                onChange={event => changeBody(event.target.value)}
                onKeyDown={handleComposerKeyDown}
                placeholder="Write a message… Type @ to mention a teammate."
                rows="3"
                maxLength="5000"
                aria-label="Write a chat message"
              />

              <small className="muted">
                Press Enter to send · Shift + Enter for a new line
              </small>

              {previews.length > 0 && (
                <div className="chat-upload-previews">
                  {previews.map((item, index) => (
                    <div
                      className="chat-upload-preview"
                      key={`${item.file.name}-${index}`}
                    >
                      <img src={item.url} alt={item.file.name} />

                      <button
                        type="button"
                        onClick={() => removeSelectedFile(index)}
                        aria-label={`Remove ${item.file.name}`}
                      >
                        <X size={13} />
                      </button>

                      <small>{item.file.name}</small>
                    </div>
                  ))}
                </div>
              )}

              <input
                ref={fileInputRef}
                className="chat-file-input"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                onChange={handleFileSelection}
              />

              <div className="collaboration-composer-footer">
                <div className="chat-composer-tools">
                  <button
                    type="button"
                    className="chat-attach-button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={sending || selectedFiles.length >= MAX_FILES}
                  >
                    <Paperclip size={15} />
                    Attach images
                  </button>

                  <small>
                    {selectedFiles.length}/{MAX_FILES} · Max 5 MB each
                  </small>
                </div>

                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={
                    sending ||
                    (!body.trim() && selectedFiles.length === 0)
                  }
                >
                  <Send size={15} />
                  {sending ? 'Sending…' : 'Send message'}
                </button>
              </div>
            </form>
          ) : (
            <div className="collaboration-readonly-note">
              You have read-only access to this workspace conversation.
            </div>
          )}
        </section>

        <aside className="panel collaboration-sidebar">
          <div className="collaboration-panel-head">
            <div className="collaboration-panel-icon">
              <Users size={18} />
            </div>

            <div>
              <h2>Workspace members</h2>
              <p>{members.length} people in this workspace</p>
            </div>
          </div>

          <div className="collaboration-member-list">
            {members.map(member => (
              <div className="collaboration-member" key={member._id}>
                <Avatar name={member.name} />

                <span>
                  <b>{member.name}</b>
                  <small>{member.email}</small>
                </span>

                <em>{member.role}</em>
              </div>
            ))}
          </div>
        </aside>
      </div>

      <section className="panel collaboration-activity">
        <div className="collaboration-panel-head">
          <div className="collaboration-panel-icon">
            <Activity size={18} />
          </div>

          <div>
            <h2>Recent task activity</h2>
            <p>Comments and updates from across your workspace</p>
          </div>
        </div>

        {activities.length ? (
          <div className="collaboration-activity-list">
            {activities.slice(0, 12).map((item, index) => (
              <div
                className="collaboration-activity-item"
                key={`${item.taskId}-${item.createdAt}-${index}`}
              >
                <span className="activity-dot" />

                <div>
                  <b>{item.actor}</b>
                  <p>{item.message}</p>

                  <small>
                    {item.taskTitle}
                    {item.project ? ` · ${item.project}` : ''}
                    {' · '}
                    {shortDate(item.createdAt)}
                  </small>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted collaboration-no-activity">
            Task comments and updates will appear here.
          </p>
        )}
      </section>
    </div>
  );
}
