import React from 'react';
import { Icons } from './Icons';

function WelcomeScreen({ onStartNewChat }) {
  return (
    <main className="welcome-container">
      <div style={{ marginBottom: '12px' }}>
        <Icons.AppLogo />
      </div>
      <div className="welcome-logo">Viewchat</div>
      <h2 className="welcome-title">Next-gen communication</h2>
      <p className="welcome-desc">
        Select a conversation from the sidebar or start a new chat. Switch between Midnight, Amethyst, and Forest themes from your profile.
      </p>
      {onStartNewChat && (
        <button
          type="button"
          className="send-btn"
          style={{ width: 'auto', padding: '0 24px', fontWeight: 600, fontSize: '14.5px' }}
          onClick={onStartNewChat}
        >
          Start New Chat
        </button>
      )}
      <div className="welcome-footer">
        Viewchat · Real-time Messaging &amp; Themes
      </div>
    </main>
  );
}

export default WelcomeScreen;
