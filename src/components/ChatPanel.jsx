import React, { useState, useRef, useEffect } from 'react';
import { Icons } from './Icons';
import Avatar from './Avatar';
import { storage } from '../firebase';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';

const QUICK_EMOJIS = [
  '😀', '😂', '😍', '🥳', '😎', '🤔', '😅',
  '👍', '👏', '🙌', '🔥', '✨', '💯', '❤️',
  '🎉', '🚀', '💡', '☕', '🌙', '⚡', '🙏',
];

const REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '🔥'];

const SLASH_COMMANDS = [
  { cmd: '/poll', desc: 'Create an interactive poll' },
  { cmd: '/saved', desc: 'Open Saved Messages' },
  { cmd: '/shrug', desc: 'Send ¯\\_(ツ)_/¯' },
  { cmd: '/dice', desc: 'Roll a 6-sided die' },
  { cmd: '/flip', desc: 'Flip a coin' },
  { cmd: '/time', desc: 'Insert current date & time' },
  { cmd: '/clear', desc: 'Clear chat history' },
];

const URL_REGEX = /(https?:\/\/[^\s]+)/g;

const renderTextWithLinks = (text) => {
  if (!text) return null;
  const parts = text.split(URL_REGEX);
  return parts.map((part, idx) =>
    /^https?:\/\/[^\s]+$/.test(part) ? (
      <a
        key={idx}
        href={part}
        target="_blank"
        rel="noopener noreferrer"
        className="message-link"
      >
        {part}
      </a>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
};

const formatRecTime = (secs) => {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

function ChatPanel({
  selectedChat,
  currentUserId,
  newMessage,
  setNewMessage,
  sendMessage,
  onToggleReaction,
  onEditMessage,
  onDeleteMessage,
  onPinMessage,
  onOpenForward,
  onOpenPoll,
  onVotePoll,
  onScheduleMessage,
  onOpenSaved,
  onToggleMute,
  onMarkUnread,
  chatMessagesRef,
  setCallingState,
  onClearChat,
  onDeleteChat,
  onBack,
  isTyping,
  isDemoMode,
  wallpaper = 'aurora',
  onNotify,
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [infoTab, setInfoTab] = useState('media'); // 'media' | 'files' | 'links' | 'voice'
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [isEmojiOpen, setIsEmojiOpen] = useState(false);
  const [isScheduleOpen, setIsScheduleOpen] = useState(false);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState(null);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [replyTarget, setReplyTarget] = useState(null);
  const [editingMsg, setEditingMsg] = useState(null);
  const [attachment, setAttachment] = useState(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Voice recording state
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingTimerRef = useRef(null);
  const cancelRecordingRef = useRef(false);

  const fileInputRef = useRef(null);
  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const emojiRef = useRef(null);
  const previewUrlRef = useRef(null);
  const highlightTimerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setIsMenuOpen(false);
      }
      if (emojiRef.current && !emojiRef.current.contains(e.target)) {
        setIsEmojiOpen(false);
        setIsScheduleOpen(false);
      }
      if (!e.target.closest?.('.reaction-anchor')) {
        setActiveReactionMsgId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        cancelRecordingRef.current = true;
        mediaRecorderRef.current.stop();
      }
      if (previewUrlRef.current && !isDemoMode) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, [isDemoMode]);

  if (!selectedChat) return null;

  const messages = selectedChat.messages || [];
  const normalizedChatSearch = chatSearchQuery.trim().toLowerCase();
  const visibleMessages = normalizedChatSearch
    ? messages.filter((m) => (m.text || '').toLowerCase().includes(normalizedChatSearch))
    : messages;

  const sharedMedia = messages.filter(
    (m) => m.attachment && (m.attachment.type === 'image' || m.attachment.type === 'video')
  );
  const sharedFiles = messages.filter((m) => m.attachment && m.attachment.type === 'file');
  const sharedVoice = messages.filter((m) => m.attachment && m.attachment.type === 'audio');
  const sharedLinks = messages.flatMap((m) => (m.text || '').match(URL_REGEX) || []);

  const matchingCommands =
    !editingMsg && newMessage.startsWith('/') && !newMessage.includes(' ')
      ? SLASH_COMMANDS.filter((c) => c.cmd.startsWith(newMessage.toLowerCase()))
      : [];

  const handleRunCommand = (cmd) => {
    setNewMessage('');
    if (cmd === '/poll') onOpenPoll?.();
    else if (cmd === '/saved') onOpenSaved?.();
    else if (cmd === '/clear') onClearChat?.();
    else if (cmd === '/shrug') setNewMessage('¯\\_(ツ)_/¯');
    else if (cmd === '/dice') setNewMessage(`🎲 Rolled a ${Math.floor(Math.random() * 6) + 1}!`);
    else if (cmd === '/flip') setNewMessage(`🪙 ${Math.random() < 0.5 ? 'Heads' : 'Tails'}!`);
    else if (cmd === '/time') setNewMessage(new Date().toLocaleString());
    inputRef.current?.focus();
  };

  const handleMessagesScroll = () => {
    const el = chatMessagesRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBottom(distanceFromBottom > 140);
  };

  const scrollToBottom = () => {
    const el = chatMessagesRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  };

  const applyFile = (file) => {
    if (!file) return;
    if (previewUrlRef.current && !isDemoMode) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    const type = file.type.startsWith('image/')
      ? 'image'
      : file.type.startsWith('video/')
      ? 'video'
      : file.type.startsWith('audio/')
      ? 'audio'
      : 'file';
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setAttachment({ file, type, url, name: file.name });
  };

  const handleJumpToPinned = () => {
    const pinnedId = selectedChat.pinnedMessage?.id;
    if (!pinnedId) return;
    const el = document.getElementById(`msg-${pinnedId}`);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMsgId(pinnedId);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = setTimeout(() => setHighlightedMsgId(null), 1500);
    }
  };

  const handleFileChange = (e) => applyFile(e.target.files?.[0]);

  const handleDragOver = (e) => {
    e.preventDefault();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      applyFile(file);
      onNotify?.(`Attached ${file.name}`);
    }
  };

  const removeAttachment = () => {
    if (previewUrlRef.current && !isDemoMode) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setAttachment(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const uploadAttachmentIfNeeded = async (item) => {
    if (!item?.file) return null;
    if (isDemoMode || !storage) {
      return { type: item.type, url: item.url, name: item.name };
    }
    setIsUploading(true);
    try {
      const storageRef = ref(storage, `chats/${selectedChat.id}/${Date.now()}_${item.name}`);
      const uploadTask = uploadBytesResumable(storageRef, item.file);
      return await new Promise((resolve, reject) => {
        uploadTask.on(
          'state_changed',
          (snapshot) => {
            const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
            setUploadProgress(progress);
          },
          (error) => reject(error),
          async () => {
            const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
            resolve({ type: item.type, url: downloadURL, name: item.name });
          }
        );
      });
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    if (isUploading) return;

    if (editingMsg) {
      if (newMessage.trim()) {
        await onEditMessage?.(editingMsg.id, newMessage);
      }
      setEditingMsg(null);
      setNewMessage('');
      return;
    }

    if (newMessage.trim().startsWith('/') && !attachment) {
      const exact = SLASH_COMMANDS.find((c) => c.cmd === newMessage.trim().toLowerCase());
      if (exact) {
        handleRunCommand(exact.cmd);
        return;
      }
    }

    if (!newMessage.trim() && !attachment) return;

    let finalAttachment = null;
    if (attachment?.file) {
      try {
        finalAttachment = await uploadAttachmentIfNeeded(attachment);
      } catch (err) {
        console.error('Upload error:', err);
        onNotify?.('Failed to upload attachment.');
        return;
      }
    }

    const replyMeta = replyTarget
      ? {
          id: replyTarget.id,
          senderName: replyTarget.senderName || selectedChat.name,
          text:
            replyTarget.text ||
            (replyTarget.attachment ? `[${replyTarget.attachment.type}]` : ''),
        }
      : null;

    await sendMessage(e, finalAttachment, replyMeta);
    if (!isDemoMode && previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
    }
    previewUrlRef.current = null;
    setAttachment(null);
    setReplyTarget(null);
    setIsEmojiOpen(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify?.('Voice recording is not supported in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordingTimerRef.current) clearInterval(recordingTimerRef.current);
        setIsRecording(false);
        setRecordingSeconds(0);

        if (cancelRecordingRef.current || audioChunksRef.current.length === 0) return;

        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const fileName = `voice-note-${Date.now()}.webm`;
        const file = new File([blob], fileName, { type: 'audio/webm' });
        const localUrl = URL.createObjectURL(blob);

        try {
          const uploaded = await uploadAttachmentIfNeeded({
            file,
            type: 'audio',
            url: localUrl,
            name: fileName,
          });
          await sendMessage(null, uploaded, null);
        } catch (err) {
          console.error('Voice upload error:', err);
          onNotify?.('Failed to send voice note.');
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsRecording(true);
      setRecordingSeconds(0);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      onNotify?.('Microphone permission denied.');
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRecordingRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCopyMessage = async (text) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      onNotify?.('Copied to clipboard.');
    } catch {
      onNotify?.('Could not copy text.');
    }
  };

  const handleStartEdit = (ms) => {
    setReplyTarget(null);
    setEditingMsg(ms);
    setNewMessage(ms.text || '');
    inputRef.current?.focus();
  };

  const handleStartReply = (ms) => {
    setEditingMsg(null);
    setReplyTarget(ms);
    inputRef.current?.focus();
  };

  const renderHeaderAvatar = () => {
    if (selectedChat.isSaved) {
      return (
        <div className="chat-item-pic saved-avatar" style={{ width: '42px', height: '42px', flexShrink: 0 }}>
          <Icons.Bookmark />
        </div>
      );
    }
    if (selectedChat.isChannel) {
      return (
        <div className="chat-item-pic channel-avatar" style={{ width: '42px', height: '42px', flexShrink: 0 }}>
          <Icons.Megaphone />
        </div>
      );
    }
    return (
      <Avatar
        src={selectedChat.avatar}
        name={selectedChat.name}
        className="chat-item-pic"
        style={{ width: '42px', height: '42px', flexShrink: 0 }}
      />
    );
  };

  const getHeaderSubtitle = () => {
    if (isTyping) return <span className="typing-indicator">typing...</span>;
    if (selectedChat.isSaved) return 'personal cloud storage';
    if (selectedChat.isChannel) return `${(selectedChat.subscribers || 1).toLocaleString()} subscribers`;
    if (selectedChat.isGroup) return `${selectedChat.participants?.length || 0} members`;
    return selectedChat.status === 'online' ? 'online' : 'last seen recently';
  };

  const canSendText = Boolean(newMessage.trim() || attachment || editingMsg);

  return (
    <section className="chat-panel">
      <div
        className={`chat-panel-main wallpaper-${wallpaper}`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="drop-overlay">
            <Icons.Attach />
            <span>Drop file to attach</span>
          </div>
        )}

        <header className="chat-header">
          <button
            type="button"
            className="icon-btn mobile-back-btn"
            onClick={onBack}
            aria-label="Back to chats"
          >
            <Icons.Back />
          </button>

          <button
            type="button"
            className="chat-header-profile"
            onClick={() => setIsInfoOpen((prev) => !prev)}
          >
            {renderHeaderAvatar()}
            <div style={{ minWidth: 0 }}>
              <div className="chat-item-name">
                {selectedChat.name}
                {selectedChat.muted && (
                  <span className="muted-icon" title="Muted">
                    <Icons.BellOff />
                  </span>
                )}
              </div>
              <div
                className="chat-header-status"
                style={{
                  color:
                    selectedChat.status === 'online' || isTyping
                      ? 'var(--accent-primary)'
                      : 'var(--text-muted)',
                }}
              >
                {getHeaderSubtitle()}
              </div>
            </div>
          </button>

          <div className="header-icons">
            <button
              type="button"
              className={`icon-btn ${isSearchOpen ? 'active' : ''}`}
              title="Search in chat"
              aria-label="Search in chat"
              onClick={() => {
                setIsSearchOpen((prev) => !prev);
                setChatSearchQuery('');
              }}
            >
              <Icons.Search />
            </button>
            {!selectedChat.isSaved && !selectedChat.isChannel && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  title="Voice call"
                  aria-label="Start voice call"
                  onClick={() => setCallingState('voice')}
                >
                  <Icons.Call />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  title="Video call"
                  aria-label="Start video call"
                  onClick={() => setCallingState('video')}
                >
                  <Icons.Video />
                </button>
              </>
            )}
            <div className="menu-anchor" ref={menuRef}>
              <button
                type="button"
                className={`icon-btn ${isMenuOpen ? 'active' : ''}`}
                title="More options"
                aria-label="More options"
                onClick={() => setIsMenuOpen((prev) => !prev)}
              >
                <Icons.Menu />
              </button>
              {isMenuOpen && (
                <div className="dropdown-menu">
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      setIsInfoOpen(true);
                      setIsMenuOpen(false);
                    }}
                  >
                    <Icons.Profile />{' '}
                    {selectedChat.isChannel
                      ? 'Channel Info'
                      : selectedChat.isGroup
                      ? 'Group Info'
                      : 'Chat Info'}
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onToggleMute?.();
                      setIsMenuOpen(false);
                    }}
                  >
                    {selectedChat.muted ? <Icons.Bell /> : <Icons.BellOff />}
                    {selectedChat.muted ? 'Unmute' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onMarkUnread?.();
                      setIsMenuOpen(false);
                    }}
                  >
                    <Icons.Bookmark /> Mark as Unread
                  </button>
                  <button
                    type="button"
                    className="menu-item"
                    onClick={() => {
                      onClearChat();
                      setIsMenuOpen(false);
                    }}
                  >
                    <Icons.Clear /> Clear History
                  </button>
                  {!selectedChat.isSaved && (
                    <button
                      type="button"
                      className="menu-item delete"
                      onClick={() => {
                        onDeleteChat();
                        setIsMenuOpen(false);
                      }}
                    >
                      <Icons.Trash /> Delete Chat
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Telegram-style Pinned Message Banner */}
        {selectedChat.pinnedMessage && (
          <div className="pinned-msg-bar" onClick={handleJumpToPinned}>
            <div className="pinned-msg-accent" />
            <div className="pinned-msg-content">
              <div className="pinned-msg-title">Pinned Message</div>
              <div className="pinned-msg-text">{selectedChat.pinnedMessage.text}</div>
            </div>
            <button
              type="button"
              className="icon-btn"
              title="Unpin message"
              aria-label="Unpin message"
              onClick={(e) => {
                e.stopPropagation();
                onPinMessage?.(null);
              }}
            >
              <Icons.Close />
            </button>
          </div>
        )}

        {isSearchOpen && (
          <div className="chat-search-bar">
            <Icons.Search />
            <input
              type="text"
              placeholder="Search messages in this chat..."
              value={chatSearchQuery}
              onChange={(e) => setChatSearchQuery(e.target.value)}
              autoFocus
            />
            {normalizedChatSearch && (
              <span className="chat-search-count">
                {visibleMessages.length} {visibleMessages.length === 1 ? 'match' : 'matches'}
              </span>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setIsSearchOpen(false);
                setChatSearchQuery('');
              }}
              aria-label="Close message search"
            >
              <Icons.Close />
            </button>
          </div>
        )}

        <div className="chat-messages" ref={chatMessagesRef} onScroll={handleMessagesScroll}>
          {visibleMessages.length > 0 ? (
            <>
              <div className="date-divider">TODAY</div>
              {visibleMessages.map((ms, index) => {
                const isSent = typeof ms.sent === 'boolean' ? ms.sent : ms.senderId === currentUserId;
                const reactionEntries = Object.entries(ms.reactions || {}).filter(
                  ([, users]) => Array.isArray(users) && users.length > 0
                );
                const msgId = ms.id || `idx-${index}`;
                const isReactionOpen = activeReactionMsgId === msgId;
                const isPinned = selectedChat.pinnedMessage?.id === ms.id;

                return (
                  <div
                    key={msgId}
                    id={`msg-${ms.id}`}
                    className={`message-row ${isSent ? 'sent' : 'received'} ${
                      highlightedMsgId === ms.id ? 'highlighted' : ''
                    }`}
                  >
                    <div className="message-bubble-wrap">
                      <div className={`message ${isSent ? 'sent' : 'received'}`}>
                        {ms.forwardedFrom && (
                          <div className="forwarded-label">
                            <Icons.Forward /> Forwarded from {ms.forwardedFrom}
                          </div>
                        )}

                        {selectedChat.isGroup && !isSent && ms.senderName && (
                          <div className="message-sender-label">{ms.senderName}</div>
                        )}

                        {ms.replyTo && (
                          <div className="quoted-reply">
                            <div className="quoted-reply-sender">{ms.replyTo.senderName}</div>
                            <div className="quoted-reply-text">{ms.replyTo.text}</div>
                          </div>
                        )}

                        {ms.attachment && (
                          <div className="message-attachment">
                            {ms.attachment.type === 'image' ? (
                              <img
                                src={ms.attachment.url}
                                alt={ms.attachment.name || 'attachment'}
                                className="chat-img"
                                onClick={() => window.open(ms.attachment.url, '_blank', 'noopener,noreferrer')}
                              />
                            ) : ms.attachment.type === 'video' ? (
                              <video src={ms.attachment.url} controls className="chat-video" />
                            ) : ms.attachment.type === 'audio' ? (
                              <audio src={ms.attachment.url} controls className="chat-audio" />
                            ) : (
                              <div className="file-attachment">
                                <Icons.Attach /> <span>{ms.attachment.name}</span>
                              </div>
                            )}
                          </div>
                        )}

                        {ms.poll && (
                          <div className="poll-card">
                            <div className="poll-question">{ms.poll.question}</div>
                            <div className="poll-meta">
                              {ms.poll.multiple ? 'Multiple choice poll' : 'Single choice poll'}
                            </div>
                            <div className="poll-options">
                              {ms.poll.options.map((opt) => {
                                const totalVotes = ms.poll.options.reduce(
                                  (sum, o) => sum + (Array.isArray(o.votes) ? o.votes.length : 0),
                                  0
                                );
                                const optVotes = Array.isArray(opt.votes) ? opt.votes.length : 0;
                                const pct = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;
                                const voted = Array.isArray(opt.votes) && opt.votes.includes(currentUserId);
                                return (
                                  <button
                                    type="button"
                                    key={opt.id}
                                    className={`poll-option ${voted ? 'voted' : ''}`}
                                    onClick={() => onVotePoll?.(ms.id, opt.id)}
                                  >
                                    <div className="poll-bar" style={{ width: `${pct}%` }} />
                                    <div className="poll-option-row">
                                      <span className="poll-option-label">
                                        {voted && <Icons.Check />}
                                        <span>{opt.text}</span>
                                      </span>
                                      {totalVotes > 0 && <span className="poll-percent">{pct}%</span>}
                                    </div>
                                  </button>
                                );
                              })}
                            </div>
                            <div className="poll-footer">
                              {ms.poll.options.reduce(
                                (sum, o) => sum + (Array.isArray(o.votes) ? o.votes.length : 0),
                                0
                              )}{' '}
                              votes
                            </div>
                          </div>
                        )}

                        {ms.text && <div className="message-content">{renderTextWithLinks(ms.text)}</div>}

                        <div className="message-time">
                          {isPinned && <Icons.Pin />}
                          {ms.edited && <span className="edited-tag">edited</span>}
                          <span>{ms.time}</span>
                          {isSent && <span className="read-ticks" aria-label="Read">✓✓</span>}
                        </div>
                      </div>

                      <div className={`message-actions reaction-anchor ${isReactionOpen ? 'open' : ''}`}>
                        {isReactionOpen && (
                          <div className="reaction-picker" role="menu" aria-label="Add reaction">
                            {REACTION_EMOJIS.map((emoji) => (
                              <button
                                type="button"
                                key={emoji}
                                className="reaction-option"
                                onClick={() => {
                                  onToggleReaction?.(ms.id, emoji);
                                  setActiveReactionMsgId(null);
                                }}
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}

                        <button
                          type="button"
                          className="msg-action-btn"
                          title="React"
                          aria-label="React to message"
                          onClick={() => setActiveReactionMsgId(isReactionOpen ? null : msgId)}
                        >
                          <Icons.SmilePlus />
                        </button>
                        <button
                          type="button"
                          className="msg-action-btn"
                          title="Reply"
                          aria-label="Reply to message"
                          onClick={() => handleStartReply(ms)}
                        >
                          <Icons.Reply />
                        </button>
                        <button
                          type="button"
                          className="msg-action-btn"
                          title="Forward"
                          aria-label="Forward message"
                          onClick={() => onOpenForward?.(ms)}
                        >
                          <Icons.Forward />
                        </button>
                        <button
                          type="button"
                          className="msg-action-btn"
                          title={isPinned ? 'Unpin' : 'Pin message'}
                          aria-label={isPinned ? 'Unpin message' : 'Pin message'}
                          onClick={() => onPinMessage?.(isPinned ? null : ms)}
                        >
                          <Icons.Pin />
                        </button>
                        {ms.text && (
                          <button
                            type="button"
                            className="msg-action-btn"
                            title="Copy"
                            aria-label="Copy message"
                            onClick={() => handleCopyMessage(ms.text)}
                          >
                            <Icons.Copy />
                          </button>
                        )}
                        {isSent && ms.text && (
                          <button
                            type="button"
                            className="msg-action-btn"
                            title="Edit"
                            aria-label="Edit message"
                            onClick={() => handleStartEdit(ms)}
                          >
                            <Icons.Edit />
                          </button>
                        )}
                        {isSent && (
                          <button
                            type="button"
                            className="msg-action-btn danger"
                            title="Delete"
                            aria-label="Delete message"
                            onClick={() => onDeleteMessage?.(ms.id)}
                          >
                            <Icons.Trash />
                          </button>
                        )}
                      </div>
                    </div>

                    {reactionEntries.length > 0 && (
                      <div className="reactions-row">
                        {reactionEntries.map(([emoji, users]) => {
                          const active = users.includes(currentUserId);
                          return (
                            <button
                              type="button"
                              key={emoji}
                              className={`reaction-pill ${active ? 'active' : ''}`}
                              onClick={() => onToggleReaction?.(ms.id, emoji)}
                              title="Toggle reaction"
                            >
                              <span>{emoji}</span>
                              <span>{users.length}</span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </>
          ) : (
            <div className="empty-state" style={{ margin: 'auto' }}>
              <p>
                {normalizedChatSearch
                  ? 'No messages match your search.'
                  : selectedChat.isSaved
                  ? 'Save notes, links, or forward messages here.'
                  : `Say hello to ${selectedChat.name}!`}
              </p>
            </div>
          )}

          {isTyping && !normalizedChatSearch && (
            <div className="message-row received">
              <div className="message received">
                <div className="message-content typing-dots" aria-label="Typing">
                  <span></span>
                  <span></span>
                  <span></span>
                </div>
              </div>
            </div>
          )}
        </div>

        {showScrollBottom && (
          <button
            type="button"
            className="scroll-bottom-btn"
            onClick={scrollToBottom}
            title="Scroll to bottom"
            aria-label="Scroll to bottom"
          >
            <Icons.ArrowDown />
          </button>
        )}

        <div className="chat-composer" ref={emojiRef}>
          {matchingCommands.length > 0 && (
            <div className="command-popover" role="listbox" aria-label="Slash commands">
              {matchingCommands.map((c) => (
                <button
                  type="button"
                  key={c.cmd}
                  className="command-item"
                  onClick={() => handleRunCommand(c.cmd)}
                >
                  <span className="command-name">{c.cmd}</span>
                  <span className="command-desc">{c.desc}</span>
                </button>
              ))}
            </div>
          )}

          {isScheduleOpen && (
            <div className="command-popover" style={{ left: 'auto', right: '18px', maxWidth: '220px' }}>
              {[5, 10, 30].map((secs) => (
                <button
                  type="button"
                  key={secs}
                  className="command-item"
                  onClick={() => {
                    onScheduleMessage?.(newMessage, secs);
                    setIsScheduleOpen(false);
                  }}
                >
                  <span className="command-name">In {secs}s</span>
                  <span className="command-desc">Schedule send</span>
                </button>
              ))}
            </div>
          )}
          {isUploading && (
            <div className="upload-progress-track">
              <div className="upload-progress-fill" style={{ width: `${Math.round(uploadProgress)}%` }} />
            </div>
          )}

          {isEmojiOpen && (
            <div className="emoji-popover" role="menu" aria-label="Emoji picker">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  type="button"
                  key={emoji}
                  className="emoji-btn"
                  onClick={() => setNewMessage((prev) => prev + emoji)}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {(replyTarget || editingMsg) && (
            <div className="composer-context-bar">
              <div className="composer-context-inner">
                <div className="composer-context-title">
                  {editingMsg
                    ? 'Edit Message'
                    : `Reply to ${replyTarget.senderName || selectedChat.name}`}
                </div>
                <div className="composer-context-text">
                  {editingMsg
                    ? editingMsg.text
                    : replyTarget.text ||
                      (replyTarget.attachment ? `[${replyTarget.attachment.type}]` : '')}
                </div>
              </div>
              <button
                type="button"
                className="remove-preview"
                aria-label="Cancel"
                onClick={() => {
                  setReplyTarget(null);
                  setEditingMsg(null);
                  setNewMessage('');
                }}
              >
                <Icons.Close />
              </button>
            </div>
          )}

          {attachment && (
            <div className="attachment-preview-bar">
              <div className="preview-item">
                {attachment.type === 'image' ? (
                  <img src={attachment.url} alt="preview" />
                ) : (
                  <div className="preview-file-icon">
                    <Icons.Attach />
                  </div>
                )}
                <span className="preview-name">{attachment.name}</span>
                <button
                  type="button"
                  className="remove-preview"
                  onClick={removeAttachment}
                  aria-label="Remove attachment"
                >
                  <Icons.Close />
                </button>
              </div>
            </div>
          )}

          <form className="chat-input-container" onSubmit={handleFormSubmit}>
            {isRecording ? (
              <>
                <div className="recording-bar">
                  <span className="recording-dot" />
                  <span>Recording voice note… {formatRecTime(recordingSeconds)}</span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  title="Cancel recording"
                  aria-label="Cancel recording"
                  onClick={() => stopRecording(true)}
                >
                  <Icons.Trash />
                </button>
                <button
                  type="button"
                  className="send-btn recording"
                  title="Stop & send voice note"
                  aria-label="Stop and send voice note"
                  onClick={() => stopRecording(false)}
                >
                  <Icons.Stop />
                </button>
              </>
            ) : (
              <>
                <div className="input-actions">
                  <button
                    type="button"
                    className={`icon-btn ${isEmojiOpen ? 'active' : ''}`}
                    title="Emoji"
                    aria-label="Toggle emoji picker"
                    onClick={() => setIsEmojiOpen((prev) => !prev)}
                  >
                    <Icons.Emoji />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Create poll"
                    aria-label="Create poll"
                    onClick={onOpenPoll}
                  >
                    <Icons.Poll />
                  </button>
                  <button
                    type="button"
                    className="icon-btn"
                    title="Attach image, video, or audio"
                    aria-label="Attach file"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Icons.Attach />
                  </button>
                  <input
                    type="file"
                    ref={fileInputRef}
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                    accept="image/*,video/*,audio/*"
                  />
                </div>
                <input
                  ref={inputRef}
                  type="text"
                  className="chat-input"
                  placeholder={
                    isUploading
                      ? 'Uploading attachment...'
                      : editingMsg
                      ? 'Edit your message...'
                      : selectedChat.isChannel
                      ? 'Broadcast a message...'
                      : selectedChat.isSaved
                      ? 'Write a note to yourself...'
                      : 'Write a message...'
                  }
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  disabled={isUploading}
                />
                {newMessage.trim() && !editingMsg && !attachment && (
                  <button
                    type="button"
                    className={`icon-btn ${isScheduleOpen ? 'active' : ''}`}
                    title="Schedule message"
                    aria-label="Schedule message"
                    onClick={() => setIsScheduleOpen((prev) => !prev)}
                  >
                    <Icons.Clock />
                  </button>
                )}
                {canSendText ? (
                  <button
                    type="submit"
                    className="send-btn"
                    disabled={isUploading}
                    aria-label={editingMsg ? 'Save edit' : 'Send message'}
                    title={editingMsg ? 'Save edit' : 'Send message'}
                  >
                    {editingMsg ? <Icons.Check /> : <Icons.Send />}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="send-btn"
                    onClick={startRecording}
                    disabled={isUploading}
                    aria-label="Record voice note"
                    title="Record voice note"
                  >
                    <Icons.Mic />
                  </button>
                )}
              </>
            )}
          </form>
        </div>
      </div>

      {isInfoOpen && (
        <aside className="sidebar-overlay-content info-drawer">
          <div className="overlay-header">
            <span>
              {selectedChat.isChannel
                ? 'Channel Info'
                : selectedChat.isGroup
                ? 'Group Info'
                : 'Chat Info'}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setIsInfoOpen(false)}
              aria-label="Close info"
            >
              <Icons.Close />
            </button>
          </div>
          <div className="profile-details">
            {selectedChat.isSaved ? (
              <div className="profile-large-pic saved-avatar">
                <Icons.Bookmark />
              </div>
            ) : selectedChat.isChannel ? (
              <div className="profile-large-pic channel-avatar">
                <Icons.Megaphone />
              </div>
            ) : (
              <Avatar src={selectedChat.avatar} name={selectedChat.name} className="profile-large-pic" />
            )}
            <div style={{ textAlign: 'center' }}>
              <h2 style={{ fontSize: '20px', marginBottom: '4px' }}>{selectedChat.name}</h2>
              <p
                style={{
                  color:
                    selectedChat.status === 'online'
                      ? 'var(--accent-primary)'
                      : 'var(--text-secondary)',
                  fontSize: '13px',
                }}
              >
                {getHeaderSubtitle()}
              </p>
            </div>

            <div className="profile-field">
              <label>About</label>
              <div className="field-value" style={{ fontSize: '14px' }}>
                {selectedChat.bio || 'Product designer and tech enthusiast.'}
              </div>
            </div>

            <div className="info-tabs" role="tablist">
              <button
                type="button"
                className={`info-tab ${infoTab === 'media' ? 'active' : ''}`}
                onClick={() => setInfoTab('media')}
              >
                Media ({sharedMedia.length})
              </button>
              <button
                type="button"
                className={`info-tab ${infoTab === 'files' ? 'active' : ''}`}
                onClick={() => setInfoTab('files')}
              >
                Files ({sharedFiles.length})
              </button>
              <button
                type="button"
                className={`info-tab ${infoTab === 'links' ? 'active' : ''}`}
                onClick={() => setInfoTab('links')}
              >
                Links ({sharedLinks.length})
              </button>
              <button
                type="button"
                className={`info-tab ${infoTab === 'voice' ? 'active' : ''}`}
                onClick={() => setInfoTab('voice')}
              >
                Voice ({sharedVoice.length})
              </button>
            </div>

            <div className="profile-field">
              {infoTab === 'media' ? (
                sharedMedia.length > 0 ? (
                  <div className="media-gallery-grid">
                    {sharedMedia.map((m, idx) => (
                      <div
                        key={m.id || idx}
                        className="gallery-item"
                        onClick={() => window.open(m.attachment.url, '_blank', 'noopener,noreferrer')}
                      >
                        {m.attachment.type === 'image' ? (
                          <img src={m.attachment.url} alt={m.attachment.name || 'Shared'} />
                        ) : (
                          <video src={m.attachment.url} />
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '13px', textAlign: 'center', marginTop: 0 }}>No photos or videos yet.</p>
                )
              ) : infoTab === 'files' ? (
                sharedFiles.length > 0 ? (
                  <div className="shared-list">
                    {sharedFiles.map((m, idx) => (
                      <a
                        key={m.id || idx}
                        href={m.attachment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shared-list-item"
                      >
                        <Icons.FileText /> <span>{m.attachment.name}</span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '13px', textAlign: 'center', marginTop: 0 }}>No files shared yet.</p>
                )
              ) : infoTab === 'links' ? (
                sharedLinks.length > 0 ? (
                  <div className="shared-list">
                    {sharedLinks.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="shared-list-item"
                      >
                        <Icons.Link /> <span>{url}</span>
                      </a>
                    ))}
                  </div>
                ) : (
                  <p style={{ fontSize: '13px', textAlign: 'center', marginTop: 0 }}>No links shared yet.</p>
                )
              ) : sharedVoice.length > 0 ? (
                <div className="shared-list">
                  {sharedVoice.map((m, idx) => (
                    <div key={m.id || idx} className="shared-list-item" style={{ flexDirection: 'column', alignItems: 'stretch' }}>
                      <span style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>{m.time}</span>
                      <audio src={m.attachment.url} controls style={{ width: '100%', height: '34px' }} />
                    </div>
                  ))}
                </div>
              ) : (
                <p style={{ fontSize: '13px', textAlign: 'center', marginTop: 0 }}>No voice notes yet.</p>
              )}
            </div>
          </div>
        </aside>
      )}
    </section>
  );
}

export default ChatPanel;
