import React, { useState, useEffect } from 'react';
import { Icons } from './Icons';
import Avatar from './Avatar';

const formatDuration = (seconds) => {
  const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
};

function CallOverlay({ selectedChat, callingState, setCallingState }) {
  const [isMuted, setIsMuted] = useState(false);
  const [isSecondaryToggled, setIsSecondaryToggled] = useState(false);
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    if (!callingState) return undefined;
    const interval = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => {
      clearInterval(interval);
      setSeconds(0);
      setIsMuted(false);
      setIsSecondaryToggled(false);
    };
  }, [callingState]);

  if (!callingState) return null;

  const isConnected = seconds >= 2;

  return (
    <div className="call-overlay" role="dialog" aria-modal="true" aria-label="Active call">
      <div className="call-background">
        <Avatar src={selectedChat?.avatar} name={selectedChat?.name} className="call-bg-avatar pulsing" />
      </div>
      <div className="call-content">
        <div className="call-info">
          <Avatar src={selectedChat?.avatar} name={selectedChat?.name} className="call-main-avatar" />
          <h2 className="call-name">{selectedChat?.name}</h2>
          <p className="call-status">
            {isConnected
              ? `${callingState === 'video' ? 'VIDEO CALL' : 'VOICE CALL'} · ${formatDuration(seconds - 2)}`
              : callingState === 'video'
              ? 'VIDEO CALLING...'
              : 'CALLING...'}
          </p>
        </div>

        <div className="call-actions">
          <button
            type="button"
            className={`call-action-btn ${isMuted ? 'toggled' : ''}`}
            onClick={() => setIsMuted((prev) => !prev)}
            title={isMuted ? 'Unmute microphone' : 'Mute microphone'}
            aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
          >
            {isMuted ? <Icons.MicOff /> : <Icons.Mic />}
          </button>

          <button
            type="button"
            className="call-action-btn hangup"
            onClick={() => setCallingState(null)}
            title="End call"
            aria-label="End call"
          >
            <svg viewBox="0 0 24 24" width="26" height="26" fill="white">
              <path
                d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"
                transform="rotate(135 12 12)"
              />
            </svg>
          </button>

          <button
            type="button"
            className={`call-action-btn ${isSecondaryToggled ? 'toggled' : ''}`}
            onClick={() => setIsSecondaryToggled((prev) => !prev)}
            title={
              callingState === 'video'
                ? isSecondaryToggled
                  ? 'Turn camera on'
                  : 'Turn camera off'
                : isSecondaryToggled
                ? 'Unmute speaker'
                : 'Mute speaker'
            }
            aria-label={callingState === 'video' ? 'Toggle camera' : 'Toggle speaker'}
          >
            {callingState === 'video' ? (
              isSecondaryToggled ? <Icons.VideoOff /> : <Icons.Video />
            ) : isSecondaryToggled ? (
              <Icons.VolumeOff />
            ) : (
              <Icons.Volume />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default CallOverlay;
