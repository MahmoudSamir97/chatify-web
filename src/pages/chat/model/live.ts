import { useCallback, useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { z } from 'zod';
import { config } from '@/shared/http';
import { message, receive, history } from '@/entities/message';
import { chats } from '@/entities/conversation';
import { syncReceipts } from './receipts';
import sound from './notification.mp3';
import { useInbox } from './selection';

interface Incoming {
  'message sent': (data: unknown) => void;
  'message receipts': (data: unknown) => void;
  'message received': (data: unknown) => void;
  getOnlineUsers: (ids: unknown) => void;
  typing: (chatId: unknown) => void;
  'stop typing': (chatId: unknown) => void;
}
interface Outgoing {
  'join chat': (chatId: string) => void;
  typing: (chatId: string) => void;
  'stop typing': (chatId: string) => void;
}
type LiveSocket = Socket<Incoming, Outgoing>;
export function useLive(userId: string, selected: string | null, expire: () => void) {
  const client = useQueryClient();
  const receipts = useRef<ReturnType<typeof syncReceipts> | null>(null);
  const markRead = useCallback(
    (chatId: string, id: string) => receipts.current?.enqueue(chatId, id, 'read'),
    [],
  );
  const socket = useRef<LiveSocket | null>(null);
  const [online, setOnline] = useState(false);
  const [present, setPresent] = useState<string[]>([]);
  const [typingIn, setTypingIn] = useState<string | null>(null);
  const outgoing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const connection: LiveSocket = io(config().socket, {
      withCredentials: true,
      autoConnect: false,
    });
    socket.current = connection;
    const sync = syncReceipts(client, userId, expire);
    receipts.current = sync;
    const seen = new Set<string>();
    let incoming: ReturnType<typeof setTimeout>;
    function offline() {
      setOnline(false);
      setPresent([]);
      setTypingIn(null);
    }
    connection.on('connect', () => {
      setOnline(true);
      void sync.catchUp();
      const id = useInbox.getState().selected;
      if (id) connection.emit('join chat', id);
      void client.invalidateQueries({ queryKey: chats(userId).queryKey });
      void client.invalidateQueries({ queryKey: ['messages', userId] });
    });
    connection.on('disconnect', (reason) => {
      offline();
      if (reason === 'io server disconnect') expire();
    });
    connection.on('connect_error', (err) => {
      offline();
      if (err.message === 'Unauthorized') expire();
    });
    connection.on('getOnlineUsers', (raw) => {
      const result = z.array(z.string()).safeParse(raw);
      if (result.success) setPresent(result.data);
    });
    connection.on('message receipts', sync.update);
    connection.on('message sent', (raw) => {
      const parsed = message.safeParse(raw);
      if (parsed.success && parsed.data.sender._id === userId) {
        receive(client, userId, parsed.data);
        sync.refreshChats();
      }
    });
    connection.on('message received', (raw) => {
      const parsed = message.safeParse(raw);
      if (!parsed.success) return;
      const item = parsed.data;
      const chatId = item.chat._id;
      if (item.receipts?.some((r) => r.userId === userId && !r.deliveredAt))
        sync.enqueue(chatId, item._id, 'delivered');
      if (
        seen.has(item._id) ||
        client.getQueryData(history(userId, chatId).queryKey)?.some((m) => m._id === item._id)
      )
        return;
      seen.add(item._id);
      if (seen.size > 1000) {
        const first = seen.values().next().value;
        if (first) seen.delete(first);
      }
      receive(client, userId, item);
      sync.refreshChats();
      const inbox = useInbox.getState();
      if (inbox.sounds) void new Audio(sound).play().catch(() => undefined);
    });
    connection.on('typing', (id) => {
      if (typeof id !== 'string' || id !== useInbox.getState().selected) return;
      setTypingIn(id);
      clearTimeout(incoming);
      incoming = setTimeout(() => setTypingIn(null), 3500);
    });
    connection.on('stop typing', (id) =>
      setTypingIn((previous) => (previous === id ? null : previous)),
    );
    function disconnect() {
      connection.disconnect();
      offline();
    }
    function connect() {
      connection.connect();
    }
    window.addEventListener('offline', disconnect);
    window.addEventListener('online', connect);
    if (navigator.onLine) connect();
    return () => {
      window.removeEventListener('offline', disconnect);
      window.removeEventListener('online', connect);
      clearTimeout(incoming);
      connection.removeAllListeners();
      connection.disconnect();
      sync.dispose();
      receipts.current = null;
      socket.current = null;
    };
  }, [client, expire, userId]);
  useEffect(() => {
    const connection = socket.current;
    if (selected && connection?.connected) connection.emit('join chat', selected);
    return () => {
      clearTimeout(outgoing.current);
      if (selected && connection?.connected) connection.emit('stop typing', selected);
    };
  }, [selected]);
  function typing(active: boolean) {
    const connection = socket.current;
    if (!selected || !connection?.connected) return;
    clearTimeout(outgoing.current);
    connection.emit(active ? 'typing' : 'stop typing', selected);
    if (active)
      outgoing.current = setTimeout(() => {
        if (connection.connected) connection.emit('stop typing', selected);
      }, 2500);
  }
  return { markRead, online, present, typing, isTyping: !!selected && typingIn === selected };
}
