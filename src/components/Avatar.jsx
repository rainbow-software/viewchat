import React from 'react';

const getInitials = (avatar, name) => {
  if (avatar && typeof avatar === 'string' && !avatar.startsWith('http') && !avatar.startsWith('data:')) {
    return avatar.slice(0, 2).toUpperCase();
  }
  if (!name) return 'U';
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
};

function Avatar({ src, name, className = '', style = {}, onClick, title }) {
  const isImage =
    typeof src === 'string' &&
    (src.startsWith('http://') || src.startsWith('https://') || src.startsWith('data:') || src.startsWith('blob:'));

  return (
    <div className={className} style={style} onClick={onClick} title={title}>
      {isImage ? (
        <img
          src={src}
          alt={name || 'Avatar'}
          style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit', display: 'block' }}
        />
      ) : (
        getInitials(src, name)
      )}
    </div>
  );
}

export default Avatar;
