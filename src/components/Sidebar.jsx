import React, { useState } from 'react';
import { Icons } from './Icons';
import Avatar from './Avatar';

const WALLPAPERS = ['aurora', 'dots', 'grid', 'clean'];
const FONT_SIZES = ['small', 'normal', 'large'];

function Sidebar({
  chats,
  stories = [],
  selectedChatId,
  setSelectedChatId,
  searchQuery,
  setSearchQuery,
  searchInputRef,
  chatFilter = 'all',
  setChatFilter,
  onTogglePin,
  activeView,
  setActiveView,
  onOpenDrawer,
  onOpenNewChat,
  setIsStoryModalOpen,
  user,
  onUpdateProfile,
  theme,
  setTheme,
  wallpaper,
  setWallpaper,
  fontSize = 'normal',
  setFontSize,
  onResetDemo,
  setActiveStory,
  isDemoMode,
}) {
  const [draftName, setDraftName] = useState(user?.name || '');
  const [draftBio, setDraftBio] = useState(user?.bio || '');
  const [isEditingProfile, setIsEditingProfile] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const unreadTotal = chats.filter((c) => (c.unread || 0) > 0).length;
  const groupsTotal = chats.filter((c) => c.isGroup).length;
  const channelsTotal = chats.filter((c) => c.isChannel).length;
  const pinnedTotal = chats.filter((c) => c.pinned).length;

  const filteredChats = chats.filter((chat) => {
    if (chatFilter === 'direct' && (chat.isGroup || chat.isChannel || chat.isSaved)) return false;
    if (chatFilter === 'groups' && !chat.isGroup) return false;
    if (chatFilter === 'channels' && !chat.isChannel) return false;
    if (chatFilter === 'unread' && !(chat.unread > 0)) return false;
    if (chatFilter === 'pinned' && !chat.pinned) return false;
    if (!normalizedQuery) return true;
    const nameMatch = (chat.name || '').toLowerCase().includes(normalizedQuery);
    const msgMatch = (chat.lastMessage || '').toLowerCase().includes(normalizedQuery);
    return nameMatch || msgMatch;
  });

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    onUpdateProfile({ name: draftName, bio: draftBio });
    setIsEditingProfile(false);
  };

  const renderChatAvatar = (chat) => {
    if (chat.isSaved) {
      return (
        <div className="chat-item-pic saved-avatar">
          <Icons.Bookmark />
        </div>
      );
    }
    if (chat.isChannel) {
      return (
        <div className="chat-item-pic channel-avatar">
          <Icons.Megaphone />
        </div>
      );
    }
    return (
      <>
        <Avatar src={chat.avatar} name={chat.name} className="chat-item-pic" />
        {chat.isGroup ? (
          <span className="group-badge-icon" title="Group chat">
            <Icons.Users />
          </span>
        ) : (
          chat.status === 'online' && <span className="online-dot" />
        )}
      </>
    );
  };

  return (
    <aside className="sidebar">
      <div className="sidebar-header" style={{ gap: '10px' }}>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenDrawer}
          title="Menu"
          aria-label="Open navigation menu"
        >
          <Icons.Hamburger />
        </button>

        <div className="search-box" style={{ flexGrow: 1, padding: '8px 12px' }}>
          <Icons.Search />
          <input
            ref={searchInputRef}
            type="text"
            placeholder="Search"
            value={searchQuery}
            onChange={(e) => {
              if (activeView !== 'chats') setActiveView('chats');
              setSearchQuery(e.target.value);
            }}
            aria-label="Search conversations"
          />
          {searchQuery ? (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => setSearchQuery('')}
              aria-label="Clear search"
            >
              <Icons.Close />
            </button>
          ) : (
            <span className="shortcut-hint">Ctrl+K</span>
          )}
        </div>

        <button
          type="button"
          className="icon-btn"
          title="New message, group, or channel"
          aria-label="New message"
          onClick={onOpenNewChat}
        >
          <Icons.NewChat />
        </button>
      </div>

      {activeView === 'chats' ? (
        <>
          <div className="stories-container">
            <button
              type="button"
              className="story-item"
              onClick={() => setIsStoryModalOpen(true)}
              title="Add a story"
            >
              <div className="story-avatar-wrapper add-story">
                <div className="story-avatar add-inner">
                  <Icons.Plus />
                </div>
              </div>
              <div className="story-name">My story</div>
            </button>

            {stories.map((story) => (
              <button
                type="button"
                key={story.id}
                className="story-item"
                onClick={() => setActiveStory(story)}
              >
                <div className="story-avatar-wrapper">
                  <Avatar src={story.avatar} name={story.name} className="story-avatar" />
                </div>
                <div className="story-name">{(story.name || 'User').split(' ')[0]}</div>
              </button>
            ))}
          </div>

          <div className="filter-tabs" role="tablist" aria-label="Chat folders" style={{ paddingTop: '10px' }}>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'all'}
              className={`filter-tab ${chatFilter === 'all' ? 'active' : ''}`}
              onClick={() => setChatFilter('all')}
            >
              All
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'direct'}
              className={`filter-tab ${chatFilter === 'direct' ? 'active' : ''}`}
              onClick={() => setChatFilter('direct')}
            >
              Direct
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'groups'}
              className={`filter-tab ${chatFilter === 'groups' ? 'active' : ''}`}
              onClick={() => setChatFilter('groups')}
            >
              Groups{groupsTotal > 0 ? ` (${groupsTotal})` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'channels'}
              className={`filter-tab ${chatFilter === 'channels' ? 'active' : ''}`}
              onClick={() => setChatFilter('channels')}
            >
              Channels{channelsTotal > 0 ? ` (${channelsTotal})` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'unread'}
              className={`filter-tab ${chatFilter === 'unread' ? 'active' : ''}`}
              onClick={() => setChatFilter('unread')}
            >
              Unread{unreadTotal > 0 ? ` (${unreadTotal})` : ''}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={chatFilter === 'pinned'}
              className={`filter-tab ${chatFilter === 'pinned' ? 'active' : ''}`}
              onClick={() => setChatFilter('pinned')}
            >
              Pinned{pinnedTotal > 0 ? ` (${pinnedTotal})` : ''}
            </button>
          </div>

          <div className="chat-list">
            {filteredChats.length > 0 ? (
              filteredChats.map((chat) => (
                <div key={chat.id} className="chat-item-row">
                  <button
                    type="button"
                    className={`chat-item ${selectedChatId === chat.id ? 'active' : ''}`}
                    onClick={() => setSelectedChatId(chat.id)}
                  >
                    <div className="chat-item-pic-wrap">{renderChatAvatar(chat)}</div>
                    <div className="chat-item-info">
                      <div className="chat-item-top">
                        <div className="chat-item-name">
                          {chat.name || 'Unknown'}
                          {chat.muted && (
                            <span className="muted-icon" title="Muted">
                              <Icons.BellOff />
                            </span>
                          )}
                        </div>
                        <div className="chat-item-time">{chat.time || ''}</div>
                      </div>
                      <div className="chat-item-bottom">
                        <div className="chat-item-msg">{chat.lastMessage || 'No messages yet'}</div>
                        {chat.unread > 0 && <span className="unread-badge">{chat.unread}</span>}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`chat-pin-btn ${chat.pinned ? 'pinned' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTogglePin?.(chat.id);
                    }}
                    title={chat.pinned ? 'Unpin conversation' : 'Pin conversation'}
                    aria-label={chat.pinned ? 'Unpin conversation' : 'Pin conversation'}
                  >
                    <Icons.Pin />
                  </button>
                </div>
              ))
            ) : (
              <div className="empty-state">
                <p>
                  {normalizedQuery
                    ? 'No matching chats found.'
                    : `No chats in ${chatFilter} folder yet.`}
                </p>
                {chatFilter === 'all' && !normalizedQuery && (
                  <button type="button" className="secondary-btn" onClick={onOpenNewChat}>
                    Start a new chat
                  </button>
                )}
              </div>
            )}
          </div>
        </>
      ) : (
        <div className="sidebar-overlay-content">
          <div className="overlay-header">
            <span>Settings</span>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setActiveView('chats')}
              aria-label="Back to chats"
            >
              <Icons.Close />
            </button>
          </div>
          <div className="profile-details">
            <Avatar src={user?.avatar} name={user?.name} className="profile-large-pic" />

            <div className="profile-field">
              <label>Appearance Theme</label>
              <div className="theme-picker">
                <button
                  type="button"
                  className={`theme-option theme-telegram ${theme === 'telegram' ? 'active' : ''}`}
                  onClick={() => setTheme('telegram')}
                  title="Telegram Night"
                  aria-label="Telegram Night theme"
                />
                <button
                  type="button"
                  className={`theme-option theme-day ${theme === 'day' ? 'active' : ''}`}
                  onClick={() => setTheme('day')}
                  title="Day (Light)"
                  aria-label="Day Light theme"
                />
                <button
                  type="button"
                  className={`theme-option theme-midnight ${theme === 'midnight' ? 'active' : ''}`}
                  onClick={() => setTheme('midnight')}
                  title="Midnight"
                  aria-label="Midnight theme"
                />
                <button
                  type="button"
                  className={`theme-option theme-amethyst ${theme === 'amethyst' ? 'active' : ''}`}
                  onClick={() => setTheme('amethyst')}
                  title="Amethyst"
                  aria-label="Amethyst theme"
                />
                <button
                  type="button"
                  className={`theme-option theme-forest ${theme === 'forest' ? 'active' : ''}`}
                  onClick={() => setTheme('forest')}
                  title="Forest"
                  aria-label="Forest theme"
                />
              </div>
            </div>

            <div className="profile-field">
              <label>Chat Wallpaper</label>
              <div className="wallpaper-picker">
                {WALLPAPERS.map((wp) => (
                  <button
                    type="button"
                    key={wp}
                    className={`wallpaper-chip ${wallpaper === wp ? 'active' : ''}`}
                    onClick={() => setWallpaper(wp)}
                  >
                    {wp}
                  </button>
                ))}
              </div>
            </div>

            <div className="profile-field">
              <label>Message Text Size</label>
              <div className="wallpaper-picker" style={{ gridTemplateColumns: 'repeat(3, 1fr)' }}>
                {FONT_SIZES.map((sz) => (
                  <button
                    type="button"
                    key={sz}
                    className={`wallpaper-chip ${fontSize === sz ? 'active' : ''}`}
                    onClick={() => setFontSize?.(sz)}
                  >
                    {sz}
                  </button>
                ))}
              </div>
            </div>

            {isEditingProfile ? (
              <form className="profile-field" onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div>
                  <label htmlFor="profile-name-input">Your Name</label>
                  <input
                    id="profile-name-input"
                    type="text"
                    className="profile-edit-input"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="profile-bio-input">Bio</label>
                  <input
                    id="profile-bio-input"
                    type="text"
                    className="profile-edit-input"
                    value={draftBio}
                    onChange={(e) => setDraftBio(e.target.value)}
                    maxLength={120}
                  />
                </div>
                <div className="profile-edit-row">
                  <button
                    type="submit"
                    className="send-btn"
                    style={{ flexGrow: 1, height: '40px', width: 'auto', fontSize: '14px', fontWeight: 600 }}
                  >
                    Save Changes
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    style={{ padding: '9px 14px' }}
                    onClick={() => setIsEditingProfile(false)}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="profile-field">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label style={{ marginBottom: 0 }}>Your Name</label>
                    <button
                      type="button"
                      className="text-link-btn"
                      onClick={() => {
                        setDraftName(user?.name || '');
                        setDraftBio(user?.bio || '');
                        setIsEditingProfile(true);
                      }}
                    >
                      Edit
                    </button>
                  </div>
                  <div className="field-value" style={{ marginTop: '6px' }}>{user?.name}</div>
                </div>

                <div className="profile-field">
                  <label>Bio</label>
                  <div className="field-value">{user?.bio || 'Hey there! I am using Viewchat.'}</div>
                </div>
              </>
            )}

            <div className="profile-field">
              <label>Email</label>
              <div className="field-value">{user?.email}</div>
            </div>

            {isDemoMode && onResetDemo && (
              <button
                type="button"
                className="secondary-btn"
                style={{ width: '100%', color: 'var(--danger)', borderColor: 'rgba(239, 68, 68, 0.3)' }}
                onClick={onResetDemo}
              >
                Reset Demo Data
              </button>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

export default Sidebar;
