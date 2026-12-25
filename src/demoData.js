export const DEMO_USER = {
  uid: 'demo-user',
  name: 'Alex Rivera',
  email: 'alex.rivera@viewchat.app',
  avatar: 'AR',
  bio: 'Building clean interfaces & exploring Viewchat.',
  status: 'online',
  isDemo: true,
};

export const DEMO_CONTACTS = [
  {
    uid: 'maya-lin',
    name: 'Maya Lin',
    avatar: 'ML',
    bio: 'Design systems lead. Coffee & minimalism.',
    status: 'online',
  },
  {
    uid: 'dev-patel',
    name: 'Dev Patel',
    avatar: 'DP',
    bio: 'Shipping fast with React & WebRTC.',
    status: 'online',
  },
  {
    uid: 'elena-sato',
    name: 'Elena Sato',
    avatar: 'ES',
    bio: 'Sound designer & night-owl photographer.',
    status: 'offline',
  },
  {
    uid: 'marcus-cole',
    name: 'Marcus Cole',
    avatar: 'MC',
    bio: 'Product strategy, hiking, and sci-fi books.',
    status: 'online',
  },
];

const formatTime = (offsetMinutes = 0) => {
  const d = new Date(Date.now() - offsetMinutes * 60_000);
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

export const createInitialDemoChats = () => [
  {
    id: 'saved-messages',
    name: 'Saved Messages',
    avatar: 'SM',
    bio: 'Your personal cloud storage for notes, links, files, and forwarded messages.',
    status: 'online',
    isSaved: true,
    pinned: true,
    muted: false,
    lastMessage: 'Keep notes, links, and forwarded messages here.',
    time: formatTime(2),
    timestamp: Date.now() - 2 * 60_000,
    unread: 0,
    participants: ['demo-user'],
    pinnedMessage: null,
    messages: [
      {
        id: 'sm1',
        text: 'Welcome to Saved Messages! Forward any message here or drop files for quick access.',
        senderId: 'demo-user',
        senderName: 'Alex Rivera',
        sent: true,
        time: formatTime(2),
        timestamp: Date.now() - 2 * 60_000,
        attachment: null,
        reactions: {},
      },
    ],
  },
  {
    id: 'demo-channel-updates',
    name: 'Viewchat Updates',
    avatar: 'VU',
    bio: 'Official broadcast channel · Product updates, shortcuts, and design notes.',
    status: 'online',
    isChannel: true,
    subscribers: 1248,
    pinned: false,
    muted: false,
    lastMessage: 'New: Folders, Saved Messages, Channels & Pinned bars!',
    time: formatTime(12),
    timestamp: Date.now() - 12 * 60_000,
    unread: 1,
    participants: ['demo-user'],
    pinnedMessage: {
      id: 'ch1',
      senderName: 'Viewchat Updates',
      text: 'Press Ctrl+K anytime to quickly search all chats, groups, and channels.',
    },
    messages: [
      {
        id: 'ch1',
        text: 'Press Ctrl+K anytime to quickly search all chats, groups, and channels.',
        senderId: 'channel',
        senderName: 'Viewchat Updates',
        sent: false,
        time: formatTime(60),
        timestamp: Date.now() - 60 * 60_000,
        attachment: null,
        reactions: { '🔥': ['demo-user'], '❤️': ['maya-lin', 'dev-patel'] },
      },
      {
        id: 'ch2',
        text: 'New: Folders, Saved Messages, Channels & Pinned bars! Try typing / in any chat.',
        senderId: 'channel',
        senderName: 'Viewchat Updates',
        sent: false,
        time: formatTime(12),
        timestamp: Date.now() - 12 * 60_000,
        attachment: null,
        reactions: { '👍': ['demo-user'] },
      },
      {
        id: 'ch3',
        text: '',
        senderId: 'channel',
        senderName: 'Viewchat Updates',
        sent: false,
        time: formatTime(5),
        timestamp: Date.now() - 5 * 60_000,
        attachment: null,
        reactions: { '🔥': ['maya-lin'] },
        poll: {
          question: 'Which Viewchat theme is your favorite?',
          multiple: false,
          options: [
            { id: 'opt1', text: 'Telegram Night', votes: ['maya-lin', 'dev-patel'] },
            { id: 'opt2', text: 'Day (Light)', votes: [] },
            { id: 'opt3', text: 'Midnight Green', votes: ['elena-sato'] },
            { id: 'opt4', text: 'Amethyst Purple', votes: ['marcus-cole'] },
          ],
        },
      },
    ],
  },
  {
    id: 'demo-chat-maya',
    name: 'Maya Lin',
    avatar: 'ML',
    bio: 'Design systems lead. Coffee & minimalism.',
    status: 'online',
    lastMessage: 'The Midnight & Amethyst themes look super crisp!',
    time: formatTime(4),
    timestamp: Date.now() - 4 * 60_000,
    unread: 2,
    pinned: true,
    participants: ['demo-user', 'maya-lin'],
    messages: [
      {
        id: 'm1',
        text: 'Hey Alex! Did you get a chance to check the new Viewchat build?',
        senderId: 'maya-lin',
        senderName: 'Maya Lin',
        time: formatTime(18),
        timestamp: Date.now() - 18 * 60_000,
        attachment: null,
        reactions: { '👍': ['demo-user'] },
      },
      {
        id: 'm2',
        text: 'Just pulled it up — the animations and call overlay are wired now.',
        senderId: 'demo-user',
        senderName: 'Alex Rivera',
        time: formatTime(11),
        timestamp: Date.now() - 11 * 60_000,
        attachment: null,
        reactions: { '🔥': ['maya-lin'] },
      },
      {
        id: 'm3',
        text: 'The Midnight & Amethyst themes look super crisp!',
        senderId: 'maya-lin',
        senderName: 'Maya Lin',
        time: formatTime(4),
        timestamp: Date.now() - 4 * 60_000,
        attachment: null,
        reactions: {},
        replyTo: {
          id: 'm2',
          senderName: 'Alex Rivera',
          text: 'Just pulled it up — the animations and call overlay are wired now.',
        },
      },
    ],
  },
  {
    id: 'demo-chat-dev',
    name: 'Dev Patel',
    avatar: 'DP',
    bio: 'Shipping fast with React & WebRTC.',
    status: 'online',
    lastMessage: 'Try attaching an image or hitting the emoji button.',
    time: formatTime(42),
    timestamp: Date.now() - 42 * 60_000,
    unread: 0,
    participants: ['demo-user', 'dev-patel'],
    messages: [
      {
        id: 'd1',
        text: 'Push went green! Zero ESLint warnings too.',
        senderId: 'dev-patel',
        senderName: 'Dev Patel',
        time: formatTime(55),
        timestamp: Date.now() - 55 * 60_000,
        attachment: null,
      },
      {
        id: 'd2',
        text: 'Nice! What should we test next?',
        senderId: 'demo-user',
        senderName: 'Alex Rivera',
        time: formatTime(48),
        timestamp: Date.now() - 48 * 60_000,
        attachment: null,
      },
      {
        id: 'd3',
        text: 'Try attaching an image or hitting the emoji button.',
        senderId: 'dev-patel',
        senderName: 'Dev Patel',
        time: formatTime(42),
        timestamp: Date.now() - 42 * 60_000,
        attachment: null,
      },
    ],
  },
  {
    id: 'demo-chat-elena',
    name: 'Elena Sato',
    avatar: 'ES',
    bio: 'Sound designer & night-owl photographer.',
    status: 'offline',
    lastMessage: 'Sharing the rooftop photos tonight.',
    time: formatTime(185),
    timestamp: Date.now() - 185 * 60_000,
    unread: 0,
    participants: ['demo-user', 'elena-sato'],
    messages: [
      {
        id: 'e1',
        text: 'Sharing the rooftop photos tonight.',
        senderId: 'elena-sato',
        senderName: 'Elena Sato',
        time: formatTime(185),
        timestamp: Date.now() - 185 * 60_000,
        attachment: null,
      },
    ],
  },
];

export const createInitialDemoStories = () => [
  {
    id: 'story-maya',
    name: 'Maya Lin',
    avatar: 'ML',
    storyText: 'Refining the glassmorphic header tokens for v2.1.',
    bg: 'linear-gradient(135deg, #005c4b 0%, #0b0e11 100%)',
    time: '12m ago',
    timestamp: Date.now() - 12 * 60_000,
  },
  {
    id: 'story-dev',
    name: 'Dev Patel',
    avatar: 'DP',
    storyText: 'Zero-latency chat feels so good with Vite + React 19.',
    bg: 'linear-gradient(135deg, #4c1d95 0%, #0f0a1a 100%)',
    time: '1h ago',
    timestamp: Date.now() - 60 * 60_000,
  },
  {
    id: 'story-marcus',
    name: 'Marcus Cole',
    avatar: 'MC',
    storyText: 'Morning trail run complete before standup.',
    bg: 'linear-gradient(135deg, #065f46 0%, #0a0f0d 100%)',
    time: '3h ago',
    timestamp: Date.now() - 180 * 60_000,
  },
];

export const createDemoChat = (chatId, userUid, contact) => ({
  id: chatId,
  name: contact.name,
  lastMessage: 'Say hi to start the conversation!',
  time: 'Just now',
  timestamp: Date.now(),
  status: contact.status || 'online',
  avatar: contact.avatar || contact.name.slice(0, 2).toUpperCase(),
  bio: contact.bio || '',
  participants: [userUid, contact.uid],
  messages: [],
  unread: 0,
  pinned: false,
});

export const createDemoGroupChat = (groupName, userUid, members) => {
  const memberIds = [userUid, ...members.map((m) => m.uid)];
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    id: `group-${Date.now()}`,
    name: groupName.trim(),
    avatar: groupName
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    bio: `Group · ${memberIds.length} members (${members.map((m) => m.name.split(' ')[0]).join(', ')}, You)`,
    status: 'online',
    isGroup: true,
    members: memberIds,
    participants: memberIds,
    lastMessage: 'Group created — say hello!',
    time: nowTime,
    timestamp: Date.now(),
    unread: 0,
    pinned: false,
    messages: [],
  };
};

export const createDemoChannel = (channelName, description, userUid) => {
  const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return {
    id: `channel-${Date.now()}`,
    name: channelName.trim(),
    avatar: channelName
      .trim()
      .split(/\s+/)
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase(),
    bio: description.trim() || 'Broadcast channel',
    status: 'online',
    isChannel: true,
    subscribers: 1,
    participants: [userUid],
    lastMessage: 'Channel created',
    time: nowTime,
    timestamp: Date.now(),
    unread: 0,
    pinned: false,
    muted: false,
    pinnedMessage: null,
    messages: [],
  };
};

export const createDemoMessage = ({
  text,
  senderId,
  senderName,
  sent,
  time,
  attachment,
  replyTo,
  forwardedFrom,
  poll,
}) => ({
  id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
  text,
  senderId,
  senderName,
  sent,
  time,
  timestamp: Date.now(),
  attachment: attachment ? { ...attachment } : null,
  replyTo: replyTo || null,
  forwardedFrom: forwardedFrom || null,
  poll: poll || null,
  reactions: {},
});

export const createDemoStory = (user, text, bg) => ({
  id: `story-${Date.now()}`,
  name: user.name,
  avatar: user.avatar,
  storyText: text,
  bg,
  time: 'Just now',
  timestamp: Date.now(),
});

export const DEMO_REPLIES = [
  'Got it! That sounds really clean.',
  'Love that idea — let me check it on mobile too.',
  'Agreed! The dark theme contrast is spot-on.',
  'Nice! Feel free to drop a screenshot here.',
  'Awesome, let’s sync after lunch.',
];
