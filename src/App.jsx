import React, { useState, useEffect, useRef, useCallback } from 'react';
import { auth, db, isFirebaseConfigured } from './firebase';
import { onAuthStateChanged, updateProfile } from 'firebase/auth';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  setDoc,
  doc,
  serverTimestamp,
  updateDoc,
  deleteDoc,
  getDocs,
  writeBatch,
  where,
} from 'firebase/firestore';
import './index.css';
import Sidebar from './components/Sidebar';
import ChatPanel from './components/ChatPanel';
import WelcomeScreen from './components/WelcomeScreen';
import CallOverlay from './components/CallOverlay';
import LoginPage from './components/LoginPage';
import Avatar from './components/Avatar';
import { Icons } from './components/Icons';
import {
  DEMO_USER,
  DEMO_CONTACTS,
  DEMO_REPLIES,
  createDemoChannel,
  createDemoChat,
  createDemoGroupChat,
  createDemoMessage,
  createDemoStory,
  createInitialDemoChats,
  createInitialDemoStories,
} from './demoData';

const DEMO_STORAGE_KEY = 'viewchat_demo_state_v3';

const STORY_GRADIENTS = [
  'linear-gradient(135deg, #2b5278 0%, #0e1621 100%)',
  'linear-gradient(135deg, #4c1d95 0%, #0f0a1a 100%)',
  'linear-gradient(135deg, #065f46 0%, #0a0f0d 100%)',
  'linear-gradient(135deg, #1d4ed8 0%, #0f172a 100%)',
];

const getDirectChatId = (uidA, uidB) => [uidA, uidB].sort().join('_');

const loadSavedDemoState = () => {
  try {
    const raw = localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.chats) && Array.isArray(parsed.stories) && parsed.user) {
      return parsed;
    }
  } catch {
    // Ignore corrupted storage
  }
  return null;
};

const sortChats = (list) =>
  [...list].sort((a, b) => {
    if (Boolean(a.pinned) !== Boolean(b.pinned)) return a.pinned ? -1 : 1;
    const ta = a.timestamp?.toMillis?.() ?? a.timestamp ?? 0;
    const tb = b.timestamp?.toMillis?.() ?? b.timestamp ?? 0;
    return tb - ta;
  });

function App() {
  const [user, setUser] = useState(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [chats, setChats] = useState([]);
  const [stories, setStories] = useState([]);
  const [availableUsers, setAvailableUsers] = useState([]);
  const [selectedChatId, setSelectedChatId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState('all'); // 'all' | 'direct' | 'groups' | 'channels' | 'unread' | 'pinned'
  const [newMessage, setNewMessage] = useState('');
  const [activeView, setActiveView] = useState('chats'); // 'chats' | 'profile'
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNewChatModalOpen, setIsNewChatModalOpen] = useState(false);
  const [modalTab, setModalTab] = useState('direct'); // 'direct' | 'group' | 'channel'
  const [groupName, setGroupName] = useState('');
  const [selectedGroupMemberIds, setSelectedGroupMemberIds] = useState([]);
  const [channelName, setChannelName] = useState('');
  const [channelDesc, setChannelDesc] = useState('');
  const [forwardSource, setForwardSource] = useState(null);
  const [isStoryModalOpen, setIsStoryModalOpen] = useState(false);
  const [storyDraft, setStoryDraft] = useState('');
  const [callingState, setCallingState] = useState(null); // null | 'voice' | 'video'
  const [isTyping, setIsTyping] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('viewchat_theme') || 'telegram');
  const [wallpaper, setWallpaper] = useState(() => localStorage.getItem('viewchat_wallpaper') || 'aurora');
  const [fontSize, setFontSize] = useState(() => localStorage.getItem('viewchat_font_size') || 'normal');
  const [isPollModalOpen, setIsPollModalOpen] = useState(false);
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState(['', '']);
  const [pollMultiple, setPollMultiple] = useState(false);
  const [activeStory, setActiveStory] = useState(null);
  const [toast, setToast] = useState(null);
  const chatMessagesRef = useRef(null);
  const searchInputRef = useRef(null);
  const replyTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const scheduledTimersRef = useRef([]);

  const showToast = useCallback((message) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    const timers = scheduledTimersRef.current;
    return () => {
      if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      timers.forEach((id) => clearTimeout(id));
    };
  }, []);

  // Persist Demo Mode state in localStorage (skipping ephemeral blob URLs)
  useEffect(() => {
    if (!isDemoMode || !user) return;
    try {
      const sanitizedChats = chats.map((chat) => ({
        ...chat,
        messages: (chat.messages || []).map((m) =>
          m.attachment?.url?.startsWith('blob:') ? { ...m, attachment: null } : m
        ),
      }));
      localStorage.setItem(
        DEMO_STORAGE_KEY,
        JSON.stringify({ user, chats: sanitizedChats, stories })
      );
    } catch {
      // Ignore quota errors
    }
  }, [isDemoMode, user, chats, stories]);

  // Persistent Firebase session
  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db || isDemoMode) return undefined;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        const displayName = firebaseUser.displayName || 'Anonymous';
        const userData = {
          uid: firebaseUser.uid,
          name: displayName,
          email: firebaseUser.email,
          avatar: firebaseUser.photoURL || displayName.slice(0, 2).toUpperCase(),
          bio: 'Hey there! I am using Viewchat.',
          status: 'online',
          lastSeen: serverTimestamp(),
        };
        setUser(userData);
        try {
          await setDoc(doc(db, 'users', firebaseUser.uid), userData, { merge: true });
        } catch (err) {
          console.error('Error syncing user profile:', err);
        }
      } else {
        setUser(null);
      }
    });

    return () => unsubscribe();
  }, [isDemoMode]);

  // Real-time stories (Firebase mode)
  useEffect(() => {
    if (!user || isDemoMode || !db) return undefined;
    const q = query(collection(db, 'stories'), orderBy('timestamp', 'desc'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        setStories(snapshot.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.error('Error loading stories:', err)
    );
    return () => unsubscribe();
  }, [user, isDemoMode]);

  // Real-time chats (Firebase mode)
  useEffect(() => {
    if (!user || isDemoMode || !db) return undefined;
    const q = query(
      collection(db, 'conversations'),
      where('participants', 'array-contains', user.uid)
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const list = sortChats(
          snapshot.docs.map((d) => ({ id: d.id, messages: [], ...d.data() }))
        );
        setChats((prev) =>
          list.map((chat) => {
            const existing = prev.find((p) => p.id === chat.id);
            return existing?.messages?.length ? { ...chat, messages: existing.messages } : chat;
          })
        );
      },
      (err) => {
        console.error('Error loading conversations:', err);
        showToast('Could not load conversations from Firestore.');
      }
    );
    return () => unsubscribe();
  }, [user, isDemoMode, showToast]);

  // Real-time messages for selected chat (Firebase mode)
  useEffect(() => {
    if (!selectedChatId || isDemoMode || !db || !user) return undefined;
    const q = query(
      collection(db, 'conversations', selectedChatId.toString(), 'messages'),
      orderBy('timestamp', 'asc')
    );
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const messages = snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ...data,
            reactions: data.reactions || {},
            sent: data.senderId === user.uid,
          };
        });
        setChats((prev) =>
          prev.map((chat) => (chat.id === selectedChatId ? { ...chat, messages } : chat))
        );
      },
      (err) => console.error('Error loading messages:', err)
    );
    return () => unsubscribe();
  }, [selectedChatId, isDemoMode, user]);

  // Available users for New Chat modal (Firebase mode)
  useEffect(() => {
    if (!user || isDemoMode || !db) return undefined;
    const q = query(collection(db, 'users'));
    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const users = snapshot.docs.map((d) => d.data()).filter((u) => u.uid !== user.uid);
        setAvailableUsers(users);
      },
      (err) => console.error('Error loading users:', err)
    );
    return () => unsubscribe();
  }, [user, isDemoMode]);

  // Sync theme & wallpaper preferences
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('viewchat_theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('viewchat_wallpaper', wallpaper);
  }, [wallpaper]);

  useEffect(() => {
    document.documentElement.setAttribute('data-font', fontSize);
    localStorage.setItem('viewchat_font_size', fontSize);
  }, [fontSize]);

  // Auto-advance story viewer after 5 seconds
  useEffect(() => {
    if (!activeStory) return undefined;
    const timer = setTimeout(() => setActiveStory(null), 5000);
    return () => clearTimeout(timer);
  }, [activeStory]);

  // Global keyboard shortcuts (Escape & Ctrl/Cmd+K)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setActiveView('chats');
        setTimeout(() => searchInputRef.current?.focus(), 20);
        return;
      }
      if (e.key !== 'Escape') return;
      if (activeStory) setActiveStory(null);
      else if (callingState) setCallingState(null);
      else if (isPollModalOpen) setIsPollModalOpen(false);
      else if (forwardSource) setForwardSource(null);
      else if (isDrawerOpen) setIsDrawerOpen(false);
      else if (isStoryModalOpen) setIsStoryModalOpen(false);
      else if (isNewChatModalOpen) setIsNewChatModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeStory, callingState, isPollModalOpen, forwardSource, isDrawerOpen, isStoryModalOpen, isNewChatModalOpen]);

  const selectedChat = chats.find((c) => c.id === selectedChatId) || null;

  useEffect(() => {
    if (chatMessagesRef.current) {
      chatMessagesRef.current.scrollTop = chatMessagesRef.current.scrollHeight;
    }
  }, [selectedChat?.messages?.length, selectedChatId, isTyping]);

  const openNewChatModal = (tab = 'direct') => {
    setModalTab(tab);
    setIsNewChatModalOpen(true);
    setIsDrawerOpen(false);
  };

  const closeNewChatModal = () => {
    setIsNewChatModalOpen(false);
    setModalTab('direct');
    setGroupName('');
    setSelectedGroupMemberIds([]);
    setChannelName('');
    setChannelDesc('');
  };

  const handleStartDemo = () => {
    const saved = loadSavedDemoState();
    if (saved) {
      setIsDemoMode(true);
      setUser(saved.user);
      setChats(sortChats(saved.chats));
      setStories(saved.stories);
      setAvailableUsers(DEMO_CONTACTS);
      setSelectedChatId(saved.chats[0]?.id || null);
      setActiveView('chats');
      showToast('Demo Mode resumed from local storage.');
      return;
    }

    const initialChats = sortChats(createInitialDemoChats());
    setIsDemoMode(true);
    setUser(DEMO_USER);
    setChats(initialChats);
    setStories(createInitialDemoStories());
    setAvailableUsers(DEMO_CONTACTS);
    setSelectedChatId(initialChats[1]?.id || initialChats[0]?.id || null);
    setActiveView('chats');
    showToast('Telegram-style Demo Mode active!');
  };

  const handleResetDemo = () => {
    localStorage.removeItem(DEMO_STORAGE_KEY);
    const initialChats = sortChats(createInitialDemoChats());
    setUser(DEMO_USER);
    setChats(initialChats);
    setStories(createInitialDemoStories());
    setSelectedChatId(initialChats[0].id);
    setChatFilter('all');
    setSearchQuery('');
    showToast('Demo data reset to defaults.');
  };

  const handleSelectChat = (chatId) => {
    setSelectedChatId(chatId);
    setActiveView('chats');
    setIsDrawerOpen(false);
    setChats((prev) => prev.map((c) => (c.id === chatId ? { ...c, unread: 0 } : c)));
  };

  const handleOpenSavedMessages = async () => {
    setIsDrawerOpen(false);
    setActiveView('chats');
    const existing = chats.find((c) => c.isSaved || c.id === 'saved-messages' || c.id === `saved_${user?.uid}`);
    if (existing) {
      handleSelectChat(existing.id);
      return;
    }

    if (!user) return;
    const savedId = isDemoMode ? 'saved-messages' : `saved_${user.uid}`;
    if (isDemoMode) {
      const savedChat = {
        id: savedId,
        name: 'Saved Messages',
        avatar: 'SM',
        bio: 'Your personal cloud storage for notes, links, and forwarded messages.',
        status: 'online',
        isSaved: true,
        pinned: true,
        muted: false,
        lastMessage: 'Save notes & forwarded messages here.',
        time: 'Just now',
        timestamp: 0,
        unread: 0,
        participants: [user.uid],
        pinnedMessage: null,
        messages: [],
      };
      setChats((prev) => sortChats([savedChat, ...prev]));
      setSelectedChatId(savedId);
      return;
    }

    try {
      await setDoc(
        doc(db, 'conversations', savedId),
        {
          name: 'Saved Messages',
          avatar: 'SM',
          bio: 'Your personal cloud storage.',
          status: 'online',
          isSaved: true,
          pinned: true,
          muted: false,
          participants: [user.uid],
          lastMessage: 'Save notes & forwarded messages here.',
          time: 'Just now',
          timestamp: serverTimestamp(),
        },
        { merge: true }
      );
      setSelectedChatId(savedId);
    } catch (err) {
      console.error('Error opening Saved Messages:', err);
      showToast('Could not open Saved Messages.');
    }
  };

  const handleTogglePin = async (chatId) => {
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const nextPinned = !target.pinned;

    setChats((prev) =>
      sortChats(prev.map((c) => (c.id === chatId ? { ...c, pinned: nextPinned } : c)))
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(doc(db, 'conversations', chatId.toString()), { pinned: nextPinned });
      } catch (err) {
        console.error('Error toggling pin:', err);
        showToast('Could not update pin status.');
        return;
      }
    }
    showToast(nextPinned ? 'Chat pinned to top.' : 'Chat unpinned.');
  };

  const handleToggleMute = async (chatId) => {
    const target = chats.find((c) => c.id === chatId);
    if (!target) return;
    const nextMuted = !target.muted;

    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, muted: nextMuted } : c))
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(doc(db, 'conversations', chatId.toString()), { muted: nextMuted });
      } catch (err) {
        console.error('Error toggling mute:', err);
        showToast('Could not update notifications.');
        return;
      }
    }
    showToast(nextMuted ? 'Notifications muted.' : 'Notifications unmuted.');
  };

  const handleMarkUnread = (chatId) => {
    setChats((prev) =>
      prev.map((c) => (c.id === chatId ? { ...c, unread: Math.max(1, c.unread || 0) } : c))
    );
    setSelectedChatId(null);
    showToast('Marked as unread.');
  };

  const handlePinMessage = async (msg) => {
    if (!selectedChatId) return;
    const pinnedMeta = msg
      ? {
          id: msg.id,
          senderName: msg.senderName || selectedChat?.name || 'Message',
          text: msg.text || (msg.attachment ? `[${msg.attachment.type}]` : ''),
        }
      : null;

    setChats((prev) =>
      prev.map((c) => (c.id === selectedChatId ? { ...c, pinnedMessage: pinnedMeta } : c))
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(doc(db, 'conversations', selectedChatId.toString()), {
          pinnedMessage: pinnedMeta,
        });
      } catch (err) {
        console.error('Error pinning message:', err);
        showToast('Could not pin message.');
        return;
      }
    }
    showToast(pinnedMeta ? 'Message pinned in chat.' : 'Message unpinned.');
  };

  const handleForwardMessage = async (targetChatId) => {
    if (!forwardSource || !user || !targetChatId) return;
    const sourceMsg = forwardSource;
    const originName = sourceMsg.forwardedFrom || sourceMsg.senderName || selectedChat?.name || 'Unknown';
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const preview = sourceMsg.text || (sourceMsg.attachment ? `Forwarded ${sourceMsg.attachment.type}` : 'Forwarded message');
    setForwardSource(null);

    if (isDemoMode) {
      const fwdMsg = createDemoMessage({
        text: sourceMsg.text || '',
        senderId: user.uid,
        senderName: user.name,
        sent: true,
        time: nowTime,
        attachment: sourceMsg.attachment || null,
        replyTo: null,
        forwardedFrom: originName,
      });
      setChats((prev) =>
        sortChats(
          prev.map((c) =>
            c.id === targetChatId
              ? {
                  ...c,
                  lastMessage: `Fwd: ${preview}`,
                  time: nowTime,
                  timestamp: fwdMsg.timestamp,
                  messages: [...(c.messages || []), fwdMsg],
                }
              : c
          )
        )
      );
      setSelectedChatId(targetChatId);
      const targetName = chats.find((c) => c.id === targetChatId)?.name || 'chat';
      showToast(`Forwarded to ${targetName}.`);
      return;
    }

    try {
      await addDoc(collection(db, 'conversations', targetChatId.toString(), 'messages'), {
        text: sourceMsg.text || '',
        senderId: user.uid,
        senderName: user.name,
        time: nowTime,
        timestamp: serverTimestamp(),
        attachment: sourceMsg.attachment || null,
        forwardedFrom: originName,
        reactions: {},
      });
      await updateDoc(doc(db, 'conversations', targetChatId.toString()), {
        lastMessage: `Fwd: ${preview}`,
        time: nowTime,
        timestamp: serverTimestamp(),
      });
      setSelectedChatId(targetChatId);
      showToast('Message forwarded.');
    } catch (err) {
      console.error('Error forwarding message:', err);
      showToast('Could not forward message.');
    }
  };

  const handleLogin = (userData) => {
    setIsDemoMode(false);
    setUser(userData);
  };

  const handleLogout = async () => {
    if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
    if (!isDemoMode && auth) {
      try {
        await auth.signOut();
      } catch (err) {
        console.error('Logout error:', err);
      }
    }
    setIsDemoMode(false);
    setUser(null);
    setChats([]);
    setStories([]);
    setAvailableUsers([]);
    setSelectedChatId(null);
    setActiveView('chats');
    setIsDrawerOpen(false);
    setCallingState(null);
    setActiveStory(null);
    setIsTyping(false);
    setChatFilter('all');
    setSearchQuery('');
  };

  const handleUpdateProfile = async ({ name, bio }) => {
    const trimmedName = name.trim();
    const trimmedBio = bio.trim();
    if (!trimmedName) return;

    const updatedAvatar =
      user.avatar && user.avatar.startsWith('http')
        ? user.avatar
        : trimmedName
            .split(/\s+/)
            .map((p) => p[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();

    setUser((prev) => ({
      ...prev,
      name: trimmedName,
      bio: trimmedBio,
      avatar: updatedAvatar,
    }));

    if (!isDemoMode && auth?.currentUser && db) {
      try {
        await updateProfile(auth.currentUser, { displayName: trimmedName });
        await setDoc(
          doc(db, 'users', auth.currentUser.uid),
          { name: trimmedName, bio: trimmedBio, avatar: updatedAvatar },
          { merge: true }
        );
      } catch (err) {
        console.error('Error updating profile:', err);
        showToast('Failed to save profile changes.');
        return;
      }
    }
    showToast('Profile updated.');
  };

  const sendMessage = async (e, attachment = null, replyTo = null) => {
    if (e) e.preventDefault();
    if ((!newMessage.trim() && !attachment) || !selectedChatId || !user) return;

    const currentChatId = selectedChatId;
    const chatSnapshot = chats.find((c) => c.id === currentChatId);
    const msgText = newMessage.trim();
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setNewMessage('');

    const lastPreview = attachment
      ? attachment.type === 'audio'
        ? 'Voice message'
        : `Sent a ${attachment.type}`
      : msgText;

    if (isDemoMode) {
      const demoMsg = createDemoMessage({
        text: msgText,
        senderId: user.uid,
        senderName: chatSnapshot?.isChannel ? chatSnapshot.name : user.name,
        sent: true,
        time: nowTime,
        attachment,
        replyTo,
      });
      setChats((prev) =>
        sortChats(
          prev.map((chat) =>
            chat.id === currentChatId
              ? {
                  ...chat,
                  lastMessage: lastPreview,
                  time: nowTime,
                  timestamp: demoMsg.timestamp,
                  messages: [...(chat.messages || []), demoMsg],
                }
              : chat
          )
        )
      );

      // Simulated reply only for Direct & Group chats (not Saved Messages or Channels)
      if (chatSnapshot && !chatSnapshot.isSaved && !chatSnapshot.isChannel) {
        setIsTyping(true);
        if (replyTimerRef.current) clearTimeout(replyTimerRef.current);
        replyTimerRef.current = setTimeout(() => {
          const replyText = DEMO_REPLIES[Math.floor(Math.random() * DEMO_REPLIES.length)];
          const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const responder = chatSnapshot.isGroup
            ? DEMO_CONTACTS[Math.floor(Math.random() * DEMO_CONTACTS.length)].name
            : chatSnapshot.name;
          const replyMsg = createDemoMessage({
            text: replyText,
            senderId: 'contact',
            senderName: responder,
            sent: false,
            time: replyTime,
            attachment: null,
            replyTo: null,
          });
          setChats((prev) =>
            sortChats(
              prev.map((chat) =>
                chat.id === currentChatId
                  ? {
                      ...chat,
                      lastMessage: chat.isGroup ? `${responder.split(' ')[0]}: ${replyText}` : replyText,
                      time: replyTime,
                      timestamp: replyMsg.timestamp,
                      messages: [...(chat.messages || []), replyMsg],
                    }
                  : chat
              )
            )
          );
          setIsTyping(false);
        }, 1150);
      }
      return;
    }

    try {
      const messageData = {
        text: msgText,
        senderId: user.uid,
        senderName: chatSnapshot?.isChannel ? chatSnapshot.name : user.name,
        time: nowTime,
        timestamp: serverTimestamp(),
        attachment: attachment ? { url: attachment.url, type: attachment.type, name: attachment.name } : null,
        replyTo: replyTo || null,
        reactions: {},
      };

      await addDoc(collection(db, 'conversations', currentChatId.toString(), 'messages'), messageData);
      await updateDoc(doc(db, 'conversations', currentChatId.toString()), {
        lastMessage: lastPreview,
        time: nowTime,
        timestamp: serverTimestamp(),
      });
    } catch (err) {
      console.error('Error sending message:', err);
      showToast('Failed to send message.');
    }
  };

  const handleToggleReaction = async (messageId, emoji) => {
    if (!selectedChatId || !user || !messageId) return;

    const currentChat = chats.find((c) => c.id === selectedChatId);
    const targetMsg = currentChat?.messages?.find((m) => m.id === messageId);
    if (!targetMsg) return;

    const currentReactions = targetMsg.reactions || {};
    const users = currentReactions[emoji] || [];
    const hasReacted = users.includes(user.uid);
    const updatedUsers = hasReacted ? users.filter((id) => id !== user.uid) : [...users, user.uid];
    const nextReactions = { ...currentReactions };
    if (updatedUsers.length === 0) delete nextReactions[emoji];
    else nextReactions[emoji] = updatedUsers;

    setChats((prev) =>
      prev.map((chat) =>
        chat.id === selectedChatId
          ? {
              ...chat,
              messages: (chat.messages || []).map((m) =>
                m.id === messageId ? { ...m, reactions: nextReactions } : m
              ),
            }
          : chat
      )
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(
          doc(db, 'conversations', selectedChatId.toString(), 'messages', messageId),
          { reactions: nextReactions }
        );
      } catch (err) {
        console.error('Error updating reaction:', err);
        showToast('Could not save reaction.');
      }
    }
  };

  const handleEditMessage = async (messageId, newText) => {
    const trimmed = newText.trim();
    if (!selectedChatId || !messageId || !trimmed) return;

    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== selectedChatId) return chat;
        const nextMsgs = (chat.messages || []).map((m) =>
          m.id === messageId ? { ...m, text: trimmed, edited: true } : m
        );
        const lastMsg = nextMsgs[nextMsgs.length - 1];
        return {
          ...chat,
          messages: nextMsgs,
          lastMessage: lastMsg?.id === messageId ? trimmed : chat.lastMessage,
        };
      })
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(
          doc(db, 'conversations', selectedChatId.toString(), 'messages', messageId),
          { text: trimmed, edited: true }
        );
      } catch (err) {
        console.error('Error editing message:', err);
        showToast('Could not edit message.');
        return;
      }
    }
    showToast('Message edited.');
  };

  const handleDeleteMessage = async (messageId) => {
    if (!selectedChatId || !messageId) return;

    setChats((prev) =>
      prev.map((chat) => {
        if (chat.id !== selectedChatId) return chat;
        const nextMsgs = (chat.messages || []).filter((m) => m.id !== messageId);
        const lastMsg = nextMsgs[nextMsgs.length - 1];
        return {
          ...chat,
          messages: nextMsgs,
          pinnedMessage: chat.pinnedMessage?.id === messageId ? null : chat.pinnedMessage,
          lastMessage: lastMsg
            ? lastMsg.text || (lastMsg.attachment ? `Sent a ${lastMsg.attachment.type}` : '')
            : 'No messages yet',
        };
      })
    );

    if (!isDemoMode && db) {
      try {
        await deleteDoc(
          doc(db, 'conversations', selectedChatId.toString(), 'messages', messageId)
        );
      } catch (err) {
        console.error('Error deleting message:', err);
        showToast('Could not delete message.');
        return;
      }
    }
    showToast('Message deleted.');
  };

  const handleScheduleMessage = (text, delaySeconds = 5) => {
    const trimmed = text.trim();
    if (!trimmed || !selectedChatId || !user) return;
    const targetChatId = selectedChatId;
    const targetName = chats.find((c) => c.id === targetChatId)?.name || 'chat';
    setNewMessage('');
    showToast(`Scheduled to send to ${targetName} in ${delaySeconds}s.`);

    const timerId = setTimeout(async () => {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (isDemoMode) {
        const msg = createDemoMessage({
          text: trimmed,
          senderId: user.uid,
          senderName: user.name,
          sent: true,
          time: nowTime,
        });
        setChats((prev) =>
          sortChats(
            prev.map((c) =>
              c.id === targetChatId
                ? { ...c, lastMessage: trimmed, time: nowTime, timestamp: msg.timestamp, messages: [...(c.messages || []), msg] }
                : c
            )
          )
        );
      } else if (db) {
        try {
          await addDoc(collection(db, 'conversations', targetChatId.toString(), 'messages'), {
            text: trimmed,
            senderId: user.uid,
            senderName: user.name,
            time: nowTime,
            timestamp: serverTimestamp(),
            reactions: {},
          });
          await updateDoc(doc(db, 'conversations', targetChatId.toString()), {
            lastMessage: trimmed,
            time: nowTime,
            timestamp: serverTimestamp(),
          });
        } catch (err) {
          console.error('Scheduled send error:', err);
        }
      }
      showToast(`Scheduled message sent to ${targetName}.`);
    }, delaySeconds * 1000);

    scheduledTimersRef.current.push(timerId);
  };

  const handleCreatePoll = async (e) => {
    e.preventDefault();
    const question = pollQuestion.trim();
    const cleaned = pollOptions.map((o) => o.trim()).filter(Boolean);
    if (!question || cleaned.length < 2 || !selectedChatId || !user) {
      showToast('Enter a question and at least 2 options.');
      return;
    }

    const poll = {
      question,
      multiple: pollMultiple,
      options: cleaned.map((text, idx) => ({
        id: `opt-${idx}-${cleaned.length}`,
        text,
        votes: [],
      })),
    };
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetChatId = selectedChatId;

    if (isDemoMode) {
      const msg = createDemoMessage({
        text: '',
        senderId: user.uid,
        senderName: user.name,
        sent: true,
        time: nowTime,
        poll,
      });
      setChats((prev) =>
        sortChats(
          prev.map((c) =>
            c.id === targetChatId
              ? { ...c, lastMessage: `📊 ${question}`, time: nowTime, timestamp: msg.timestamp, messages: [...(c.messages || []), msg] }
              : c
          )
        )
      );
    } else if (db) {
      try {
        await addDoc(collection(db, 'conversations', targetChatId.toString(), 'messages'), {
          text: '',
          senderId: user.uid,
          senderName: user.name,
          time: nowTime,
          timestamp: serverTimestamp(),
          poll,
          reactions: {},
        });
        await updateDoc(doc(db, 'conversations', targetChatId.toString()), {
          lastMessage: `📊 ${question}`,
          time: nowTime,
          timestamp: serverTimestamp(),
        });
      } catch (err) {
        console.error('Error creating poll:', err);
        showToast('Could not create poll.');
        return;
      }
    }

    setPollQuestion('');
    setPollOptions(['', '']);
    setPollMultiple(false);
    setIsPollModalOpen(false);
    showToast('Poll posted.');
  };

  const handleVotePoll = async (messageId, optionId) => {
    if (!selectedChatId || !user || !messageId) return;
    const chat = chats.find((c) => c.id === selectedChatId);
    const targetMsg = chat?.messages?.find((m) => m.id === messageId);
    if (!targetMsg?.poll) return;

    const nextOptions = targetMsg.poll.options.map((opt) => {
      const votes = Array.isArray(opt.votes) ? opt.votes : [];
      const hasVoted = votes.includes(user.uid);
      if (opt.id === optionId) {
        return {
          ...opt,
          votes: hasVoted ? votes.filter((id) => id !== user.uid) : [...votes, user.uid],
        };
      }
      if (!targetMsg.poll.multiple && hasVoted) {
        return { ...opt, votes: votes.filter((id) => id !== user.uid) };
      }
      return opt;
    });

    const nextPoll = { ...targetMsg.poll, options: nextOptions };

    setChats((prev) =>
      prev.map((c) =>
        c.id === selectedChatId
          ? {
              ...c,
              messages: (c.messages || []).map((m) =>
                m.id === messageId ? { ...m, poll: nextPoll } : m
              ),
            }
          : c
      )
    );

    if (!isDemoMode && db) {
      try {
        await updateDoc(
          doc(db, 'conversations', selectedChatId.toString(), 'messages', messageId),
          { poll: nextPoll }
        );
      } catch (err) {
        console.error('Error voting on poll:', err);
      }
    }
  };

  const handleClearChat = async () => {
    if (!selectedChatId) return;
    if (isDemoMode) {
      setChats((prev) =>
        prev.map((chat) =>
          chat.id === selectedChatId
            ? { ...chat, messages: [], pinnedMessage: null, lastMessage: 'Messages cleared' }
            : chat
        )
      );
      showToast('Chat messages cleared.');
      return;
    }

    try {
      const msgsRef = collection(db, 'conversations', selectedChatId.toString(), 'messages');
      const snapshot = await getDocs(msgsRef);
      const batch = writeBatch(db);
      snapshot.docs.forEach((d) => batch.delete(d.ref));
      batch.update(doc(db, 'conversations', selectedChatId.toString()), {
        lastMessage: 'Messages cleared',
        pinnedMessage: null,
        timestamp: serverTimestamp(),
      });
      await batch.commit();
      showToast('Chat messages cleared.');
    } catch (err) {
      console.error('Error clearing chat:', err);
      showToast('Could not clear messages.');
    }
  };

  const handleDeleteChat = async () => {
    if (!selectedChatId) return;
    const targetId = selectedChatId;
    setSelectedChatId(null);

    if (isDemoMode) {
      setChats((prev) => prev.filter((c) => c.id !== targetId));
      showToast('Chat deleted.');
      return;
    }

    try {
      const msgsRef = collection(db, 'conversations', targetId.toString(), 'messages');
      const snapshot = await getDocs(msgsRef);
      const batch = writeBatch(db);
      snapshot.docs.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      await deleteDoc(doc(db, 'conversations', targetId.toString()));
      showToast('Chat deleted.');
    } catch (err) {
      console.error('Error deleting chat:', err);
      showToast('Could not delete chat.');
    }
  };

  const startNewChat = async (contact) => {
    const existingChat = chats.find(
      (c) => !c.isGroup && !c.isChannel && !c.isSaved && (c.participants?.includes(contact.uid) || c.name === contact.name)
    );

    if (existingChat) {
      setSelectedChatId(existingChat.id);
      closeNewChatModal();
      return;
    }

    const chatId = getDirectChatId(user.uid, contact.uid || contact.name);

    if (isDemoMode) {
      const newChat = createDemoChat(chatId, user.uid, contact);
      setChats((prev) => sortChats([newChat, ...prev]));
      setSelectedChatId(chatId);
      closeNewChatModal();
      return;
    }

    try {
      const newChatData = {
        name: contact.name,
        lastMessage: 'Started a new conversation',
        time: 'Just now',
        timestamp: serverTimestamp(),
        status: contact.status || 'online',
        avatar: contact.avatar || 'U',
        bio: contact.bio || '',
        isGroup: false,
        isChannel: false,
        pinned: false,
        muted: false,
        participants: [user.uid, contact.uid],
      };
      await setDoc(doc(db, 'conversations', chatId), newChatData, { merge: true });
      setSelectedChatId(chatId);
    } catch (err) {
      console.error('Error starting new chat:', err);
      showToast('Could not start conversation.');
    }
    closeNewChatModal();
  };

  const handleToggleGroupMember = (uid) => {
    setSelectedGroupMemberIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    const trimmedName = groupName.trim();
    const members = availableUsers.filter((u) => selectedGroupMemberIds.includes(u.uid));
    if (!trimmedName || members.length < 2) {
      showToast('Enter a group name and select at least 2 members.');
      return;
    }

    if (isDemoMode) {
      const groupChat = createDemoGroupChat(trimmedName, user.uid, members);
      setChats((prev) => sortChats([groupChat, ...prev]));
      setSelectedChatId(groupChat.id);
      closeNewChatModal();
      showToast(`Group "${trimmedName}" created.`);
      return;
    }

    try {
      const memberIds = [user.uid, ...members.map((m) => m.uid)];
      const groupDoc = await addDoc(collection(db, 'conversations'), {
        name: trimmedName,
        avatar: trimmedName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        bio: `Group · ${memberIds.length} members`,
        status: 'online',
        isGroup: true,
        isChannel: false,
        pinned: false,
        muted: false,
        participants: memberIds,
        lastMessage: 'Group created — say hello!',
        time: 'Just now',
        timestamp: serverTimestamp(),
      });
      setSelectedChatId(groupDoc.id);
      closeNewChatModal();
      showToast(`Group "${trimmedName}" created.`);
    } catch (err) {
      console.error('Error creating group:', err);
      showToast('Could not create group.');
    }
  };

  const handleCreateChannel = async (e) => {
    e.preventDefault();
    const trimmedName = channelName.trim();
    if (!trimmedName) {
      showToast('Enter a channel name.');
      return;
    }

    if (isDemoMode) {
      const channelChat = createDemoChannel(trimmedName, channelDesc, user.uid);
      setChats((prev) => sortChats([channelChat, ...prev]));
      setSelectedChatId(channelChat.id);
      closeNewChatModal();
      showToast(`Channel "${trimmedName}" created.`);
      return;
    }

    try {
      const channelDoc = await addDoc(collection(db, 'conversations'), {
        name: trimmedName,
        avatar: trimmedName
          .split(/\s+/)
          .map((w) => w[0])
          .join('')
          .slice(0, 2)
          .toUpperCase(),
        bio: channelDesc.trim() || 'Broadcast channel',
        status: 'online',
        isChannel: true,
        isGroup: false,
        subscribers: 1,
        pinned: false,
        muted: false,
        participants: [user.uid],
        lastMessage: 'Channel created',
        time: 'Just now',
        timestamp: serverTimestamp(),
      });
      setSelectedChatId(channelDoc.id);
      closeNewChatModal();
      showToast(`Channel "${trimmedName}" created.`);
    } catch (err) {
      console.error('Error creating channel:', err);
      showToast('Could not create channel.');
    }
  };

  const handlePublishStory = async (e) => {
    e.preventDefault();
    const text = storyDraft.trim();
    if (!text || !user) return;

    const bg = STORY_GRADIENTS[Math.floor(Math.random() * STORY_GRADIENTS.length)];

    if (isDemoMode) {
      const newStory = createDemoStory(user, text, bg);
      setStories((prev) => [newStory, ...prev]);
      setStoryDraft('');
      setIsStoryModalOpen(false);
      showToast('Story published.');
      return;
    }

    try {
      await addDoc(collection(db, 'stories'), {
        uid: user.uid,
        name: user.name,
        avatar: user.avatar,
        storyText: text,
        bg,
        time: 'Just now',
        timestamp: serverTimestamp(),
      });
      setStoryDraft('');
      setIsStoryModalOpen(false);
      showToast('Story published.');
    } catch (err) {
      console.error('Error publishing story:', err);
      showToast('Could not publish story.');
    }
  };

  if (!user) {
    return <LoginPage onLogin={handleLogin} onStartDemo={handleStartDemo} />;
  }

  return (
    <div className={`app-container ${selectedChat ? 'has-active-chat' : ''}`}>
      <Sidebar
        chats={chats}
        stories={stories}
        selectedChatId={selectedChatId}
        setSelectedChatId={handleSelectChat}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        searchInputRef={searchInputRef}
        chatFilter={chatFilter}
        setChatFilter={setChatFilter}
        onTogglePin={handleTogglePin}
        activeView={activeView}
        setActiveView={setActiveView}
        onOpenDrawer={() => setIsDrawerOpen(true)}
        onOpenNewChat={() => openNewChatModal('direct')}
        setIsStoryModalOpen={setIsStoryModalOpen}
        user={user}
        onUpdateProfile={handleUpdateProfile}
        theme={theme}
        setTheme={setTheme}
        wallpaper={wallpaper}
        setWallpaper={setWallpaper}
        fontSize={fontSize}
        setFontSize={setFontSize}
        onResetDemo={handleResetDemo}
        setActiveStory={setActiveStory}
        isDemoMode={isDemoMode}
      />

      {selectedChat ? (
        <ChatPanel
          selectedChat={selectedChat}
          currentUserId={user.uid}
          newMessage={newMessage}
          setNewMessage={setNewMessage}
          sendMessage={sendMessage}
          onToggleReaction={handleToggleReaction}
          onEditMessage={handleEditMessage}
          onDeleteMessage={handleDeleteMessage}
          onPinMessage={handlePinMessage}
          onOpenForward={(msg) => setForwardSource(msg)}
          onOpenPoll={() => setIsPollModalOpen(true)}
          onVotePoll={handleVotePoll}
          onScheduleMessage={handleScheduleMessage}
          onOpenSaved={handleOpenSavedMessages}
          onToggleMute={() => handleToggleMute(selectedChat.id)}
          onMarkUnread={() => handleMarkUnread(selectedChat.id)}
          chatMessagesRef={chatMessagesRef}
          setCallingState={setCallingState}
          onClearChat={handleClearChat}
          onDeleteChat={handleDeleteChat}
          onBack={() => setSelectedChatId(null)}
          isTyping={isTyping}
          isDemoMode={isDemoMode}
          wallpaper={wallpaper}
          onNotify={showToast}
        />
      ) : (
        <WelcomeScreen onStartNewChat={() => openNewChatModal('direct')} />
      )}

      {/* Telegram-style Slide-out Navigation Drawer */}
      {isDrawerOpen && (
        <>
          <div className="nav-drawer-backdrop" onClick={() => setIsDrawerOpen(false)} />
          <nav className="nav-drawer" aria-label="Main navigation">
            <div className="nav-drawer-header">
              <Avatar
                src={user.avatar}
                name={user.name}
                className="profile-pic"
                style={{ width: '56px', height: '56px', fontSize: '19px' }}
              />
              <div className="nav-drawer-user">
                <div className="nav-drawer-name">{user.name}</div>
                <div className="nav-drawer-email">{user.email}</div>
              </div>
            </div>

            <div className="nav-drawer-list">
              <button type="button" className="nav-drawer-item" onClick={() => openNewChatModal('group')}>
                <Icons.Users /> <span>New Group</span>
              </button>
              <button type="button" className="nav-drawer-item" onClick={() => openNewChatModal('channel')}>
                <Icons.Megaphone /> <span>New Channel</span>
              </button>
              <button type="button" className="nav-drawer-item" onClick={() => openNewChatModal('direct')}>
                <Icons.Profile /> <span>Contacts</span>
              </button>
              <button type="button" className="nav-drawer-item" onClick={handleOpenSavedMessages}>
                <Icons.Bookmark /> <span>Saved Messages</span>
              </button>
              <div className="nav-drawer-divider" />
              <button
                type="button"
                className="nav-drawer-item"
                onClick={() => {
                  setActiveView('profile');
                  setIsDrawerOpen(false);
                }}
              >
                <Icons.Settings /> <span>Settings &amp; Themes</span>
              </button>
              <button type="button" className="nav-drawer-item danger" onClick={handleLogout}>
                <Icons.Logout /> <span>Log Out</span>
              </button>
            </div>

            <div className="nav-drawer-themes">
              <div className="nav-drawer-themes-label">Quick Theme</div>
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
          </nav>
        </>
      )}

      {/* New Chat / Group / Channel Modal */}
      {isNewChatModalOpen && (
        <div className="modal-backdrop" onClick={closeNewChatModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>
                {modalTab === 'channel'
                  ? 'New Channel'
                  : modalTab === 'group'
                  ? 'New Group'
                  : 'New Message'}
              </h2>
              <button type="button" className="close-btn" onClick={closeNewChatModal} aria-label="Close">
                ×
              </button>
            </div>

            <div className="modal-tabs">
              <button
                type="button"
                className={`modal-tab ${modalTab === 'direct' ? 'active' : ''}`}
                onClick={() => setModalTab('direct')}
              >
                <Icons.Chats /> Direct
              </button>
              <button
                type="button"
                className={`modal-tab ${modalTab === 'group' ? 'active' : ''}`}
                onClick={() => setModalTab('group')}
              >
                <Icons.Users /> Group
              </button>
              <button
                type="button"
                className={`modal-tab ${modalTab === 'channel' ? 'active' : ''}`}
                onClick={() => setModalTab('channel')}
              >
                <Icons.Megaphone /> Channel
              </button>
            </div>

            {modalTab === 'direct' ? (
              <div className="contacts-list">
                {availableUsers.length > 0 ? (
                  availableUsers.map((contact) => (
                    <button
                      type="button"
                      key={contact.uid}
                      className="chat-item"
                      onClick={() => startNewChat(contact)}
                    >
                      <div className="chat-item-pic-wrap">
                        <Avatar src={contact.avatar} name={contact.name} className="chat-item-pic" />
                        {contact.status === 'online' && <span className="online-dot" />}
                      </div>
                      <div className="chat-item-info">
                        <div className="chat-item-name">{contact.name}</div>
                        <div className="chat-item-bottom">{contact.bio || 'Click to start chatting'}</div>
                      </div>
                    </button>
                  ))
                ) : (
                  <div className="empty-state">No other users available yet.</div>
                )}
              </div>
            ) : modalTab === 'group' ? (
              <form className="modal-body" onSubmit={handleCreateGroup} style={{ padding: '14px 16px' }}>
                <input
                  type="text"
                  className="chat-input"
                  placeholder="Group name (e.g. Design Team)"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  maxLength={40}
                  required
                />
                <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                  Select at least 2 members ({selectedGroupMemberIds.length} selected):
                </div>
                <div className="contacts-list" style={{ padding: 0, maxHeight: '240px' }}>
                  {availableUsers.length > 0 ? (
                    availableUsers.map((contact) => {
                      const isChecked = selectedGroupMemberIds.includes(contact.uid);
                      return (
                        <button
                          type="button"
                          key={contact.uid}
                          className={`chat-item ${isChecked ? 'active' : ''}`}
                          onClick={() => handleToggleGroupMember(contact.uid)}
                        >
                          <div className="chat-item-pic-wrap">
                            <Avatar src={contact.avatar} name={contact.name} className="chat-item-pic" />
                          </div>
                          <div className="chat-item-info">
                            <div className="chat-item-name">{contact.name}</div>
                            <div className="chat-item-bottom">{contact.bio || 'Member'}</div>
                          </div>
                          <span className={`group-member-checkbox ${isChecked ? 'checked' : ''}`}>
                            {isChecked && <Icons.Check />}
                          </span>
                        </button>
                      );
                    })
                  ) : (
                    <div className="empty-state">No users available to add.</div>
                  )}
                </div>
                <button
                  type="submit"
                  className="send-btn"
                  style={{ width: '100%', height: '44px', fontWeight: 600 }}
                  disabled={!groupName.trim() || selectedGroupMemberIds.length < 2}
                >
                  Create Group
                </button>
              </form>
            ) : (
              <form className="modal-body" onSubmit={handleCreateChannel} style={{ padding: '16px' }}>
                <input
                  type="text"
                  className="chat-input"
                  placeholder="Channel name (e.g. Tech Digest)"
                  value={channelName}
                  onChange={(e) => setChannelName(e.target.value)}
                  maxLength={40}
                  required
                />
                <textarea
                  className="story-textarea"
                  style={{ minHeight: '84px' }}
                  placeholder="Channel description (optional)"
                  value={channelDesc}
                  onChange={(e) => setChannelDesc(e.target.value)}
                  maxLength={140}
                />
                <button
                  type="submit"
                  className="send-btn"
                  style={{ width: '100%', height: '44px', fontWeight: 600 }}
                  disabled={!channelName.trim()}
                >
                  Create Channel
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Forward Message Modal */}
      {forwardSource && (
        <div className="modal-backdrop" onClick={() => setForwardSource(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Forward Message to…</h2>
              <button type="button" className="close-btn" onClick={() => setForwardSource(null)} aria-label="Close">
                ×
              </button>
            </div>
            <div className="contacts-list">
              {chats.map((chat) => (
                <button
                  type="button"
                  key={chat.id}
                  className="chat-item"
                  onClick={() => handleForwardMessage(chat.id)}
                >
                  <div className="chat-item-pic-wrap">
                    {chat.isSaved ? (
                      <div className="chat-item-pic saved-avatar">
                        <Icons.Bookmark />
                      </div>
                    ) : chat.isChannel ? (
                      <div className="chat-item-pic channel-avatar">
                        <Icons.Megaphone />
                      </div>
                    ) : (
                      <Avatar src={chat.avatar} name={chat.name} className="chat-item-pic" />
                    )}
                  </div>
                  <div className="chat-item-info">
                    <div className="chat-item-name">{chat.name}</div>
                    <div className="chat-item-bottom">
                      {chat.isSaved ? 'Save to your cloud' : chat.isChannel ? 'Broadcast channel' : chat.isGroup ? 'Group chat' : 'Direct message'}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Create Poll Modal */}
      {isPollModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsPollModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>New Poll</h2>
              <button type="button" className="close-btn" onClick={() => setIsPollModalOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form className="modal-body" onSubmit={handleCreatePoll}>
              <input
                type="text"
                className="chat-input"
                placeholder="Ask a question..."
                value={pollQuestion}
                onChange={(e) => setPollQuestion(e.target.value)}
                maxLength={140}
                required
                autoFocus
              />
              <div style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>Answer options:</div>
              {pollOptions.map((opt, idx) => (
                <div key={idx} className="poll-option-input-row">
                  <input
                    type="text"
                    className="chat-input"
                    style={{ width: '100%' }}
                    placeholder={`Option ${idx + 1}`}
                    value={opt}
                    onChange={(e) => {
                      const next = [...pollOptions];
                      next[idx] = e.target.value;
                      setPollOptions(next);
                    }}
                    maxLength={80}
                    required={idx < 2}
                  />
                  {pollOptions.length > 2 && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => setPollOptions(pollOptions.filter((_, i) => i !== idx))}
                      aria-label="Remove option"
                    >
                      <Icons.Close />
                    </button>
                  )}
                </div>
              ))}
              {pollOptions.length < 5 && (
                <button
                  type="button"
                  className="secondary-btn"
                  onClick={() => setPollOptions([...pollOptions, ''])}
                >
                  + Add Option
                </button>
              )}
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={pollMultiple}
                  onChange={(e) => setPollMultiple(e.target.checked)}
                />
                Allow multiple answers
              </label>
              <button type="submit" className="send-btn" style={{ width: '100%', height: '44px', fontWeight: 600 }}>
                Create Poll
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Post Story Modal */}
      {isStoryModalOpen && (
        <div className="modal-backdrop" onClick={() => setIsStoryModalOpen(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Post a Story</h2>
              <button type="button" className="close-btn" onClick={() => setIsStoryModalOpen(false)} aria-label="Close">
                ×
              </button>
            </div>
            <form className="modal-body" onSubmit={handlePublishStory}>
              <textarea
                className="story-textarea"
                placeholder="Share a quick update with your contacts..."
                value={storyDraft}
                onChange={(e) => setStoryDraft(e.target.value)}
                maxLength={200}
                autoFocus
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                  {storyDraft.length}/200
                </span>
                <button
                  type="submit"
                  className="send-btn"
                  style={{ width: 'auto', padding: '0 20px', fontWeight: 600 }}
                  disabled={!storyDraft.trim()}
                >
                  Publish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeStory && (
        <div
          className="story-viewer"
          style={{ background: activeStory.bg || '#000' }}
          onClick={() => setActiveStory(null)}
        >
          <div className="story-progress-bar">
            <div className="progress-segment">
              <div key={activeStory.id} className="progress-fill"></div>
            </div>
          </div>
          <div className="story-header" onClick={(e) => e.stopPropagation()}>
            <Avatar src={activeStory.avatar} name={activeStory.name} className="story-avatar-small" />
            <div>
              <div style={{ fontWeight: 600 }}>{activeStory.name}</div>
              <div style={{ fontSize: '11.5px', opacity: 0.75 }}>{activeStory.time || 'Just now'}</div>
            </div>
            <button type="button" className="story-close" onClick={() => setActiveStory(null)} aria-label="Close story">
              <Icons.Close />
            </button>
          </div>
          <div className="story-content">
            <p>{activeStory.storyText}</p>
          </div>
        </div>
      )}

      <CallOverlay
        selectedChat={selectedChat}
        callingState={callingState}
        setCallingState={setCallingState}
      />

      {toast && (
        <div className="toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default App;
