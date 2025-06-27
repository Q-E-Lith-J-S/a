
'use client';

import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { ChatMessage, Store, UserRole } from '@/types';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Paperclip, Send, Sparkles, Loader2 } from 'lucide-react';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import Image from 'next/image';
import { storeAgent } from '@/ai/flows/storeAgent';
import {
  collection,
  query,
  orderBy,
  onSnapshot,
  addDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '@/lib/firebase';
import { cn } from '@/lib/utils';


interface AiChatTabContentProps {
  activeStore: Store;
  currentUserRole: UserRole | null;
}

export default function AiChatTabContent({ activeStore, currentUserRole }: AiChatTabContentProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = useCallback(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            setTimeout(() => {
                viewport.scrollTop = viewport.scrollHeight;
            }, 0);
        }
    }
  }, []);


  useEffect(() => {
    if (!user || !activeStore) return;

    const chatMessagesRef = collection(db, 'aiChatSessions', activeStore.id, 'users', user.uid, 'messages');
    const q = query(chatMessagesRef, orderBy('createdAt', 'asc'));

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const msgs = snapshot.docs
        .map(doc => {
            const data = doc.data();
             // For simplicity, we only store and retrieve text content in Firestore.
             // The AI flow will reconstruct history for its short-term memory during a single session.
            if (!data || !data.role || typeof data.content !== 'string') {
                return null;
            }
            return {
                id: doc.id,
                role: data.role,
                content: data.content,
                createdAt: data.createdAt?.toDate() ?? new Date(),
            } as ChatMessage;
        })
        .filter((msg): msg is ChatMessage => msg !== null);

      setMessages(msgs);
    }, (error) => {
      console.error("Error fetching chat messages: ", error);
      toast({
        title: "خطأ في تحميل المحادثة",
        description: "لم نتمكن من جلب سجل محادثاتك.",
        variant: "destructive",
      });
    });

    return () => unsubscribe();
  }, [user, activeStore, toast]);
  
   useEffect(() => {
        scrollToBottom();
  }, [messages, isLoading, scrollToBottom]);


  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSendMessage = async () => {
    if (!user || !activeStore || !currentUserRole) {
      toast({ title: "خطأ", description: "يجب تسجيل الدخول واختيار متجر.", variant: "destructive" });
      return;
    }
    const userMessageContent = input.trim();
    if (!userMessageContent && !imageFile) return;

    setIsLoading(true);
    setInput('');
    setImageFile(null);
    setImagePreview(null);
    
    // Add user message to UI immediately and to Firestore
    const userMessageForDb = {
        role: 'user' as const,
        content: userMessageContent,
        createdAt: serverTimestamp(),
    };
    await addDoc(collection(db, 'aiChatSessions', activeStore.id, 'users', user.uid, 'messages'), userMessageForDb);
    
    try {
      // Reconstruct a simple history for the AI flow.
      // The flow itself manages the complex, multi-turn tool-use history.
      const historyForAgent = messages
        .filter(m => m && m.role && typeof m.content === 'string')
        .map(m => ({ role: m.role, parts: [{ text: m.content }] })) as any[];


      const response = await storeAgent({
        prompt: userMessageContent,
        chatHistory: historyForAgent,
        storeContext: {
          id: activeStore.id,
          name: activeStore.name,
          description: activeStore.description || '',
        },
        userRole: currentUserRole,
      });
      
      const botMessageForDb = {
          role: 'model' as const,
          content: response || "عفواً، لم أتمكن من إيجاد رد.",
          createdAt: serverTimestamp(),
      };
      await addDoc(collection(db, 'aiChatSessions', activeStore.id, 'users', user.uid, 'messages'), botMessageForDb);
      
    } catch (error) {
      console.error("Error with AI agent:", error);
      const errorMessage = (error as Error).message || "عذرًا، حدث خطأ غير متوقع أثناء معالجة طلبك.";
      toast({ title: "خطأ في المساعد الذكي", description: errorMessage, variant: "destructive", duration: 10000 });
      await addDoc(collection(db, 'aiChatSessions', activeStore.id, 'users', user.uid, 'messages'), {
          role: 'model',
          content: `عذرًا، حدث خطأ أثناء معالجة طلبك: ${errorMessage}`,
          createdAt: serverTimestamp(),
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const welcomeMessage = activeStore.welcomeMessage || `أهلاً بك في متجر ${activeStore.name}! أنا مساعدك الذكي، كيف يمكنني خدمتك اليوم؟`;
  const userAvatarInitial = user?.email?.split('@')[0]?.[0]?.toUpperCase() || '؟';

  return (
    <div className="flex flex-col h-[calc(100vh-180px)] bg-card rounded-lg shadow-inner border">
        <div className="border-b p-4 shrink-0">
            <h2 className="text-2xl font-bold text-card-foreground font-headline flex items-center gap-2">
                <Sparkles className="text-primary" />
                المساعد الذكي
            </h2>
            <p className="text-muted-foreground mt-1 text-sm">مدعوم بـ Genkit. اسأل عن المنتجات، المخزون، أو اطلب إجراءات.</p>
        </div>

        <ScrollArea className="flex-1 bg-muted/20" ref={scrollAreaRef}>
            <div className="p-4 sm:p-6 space-y-6">
                {messages.length === 0 && !isLoading && (
                    <div className="p-4 bg-background rounded-lg flex items-start gap-4">
                        <Sparkles className="h-6 w-6 text-primary flex-shrink-0 mt-1" />
                        <p className="text-foreground">{welcomeMessage}</p>
                    </div>
                )}
                {messages.filter(msg => msg && (msg.content || msg.imageUrl)).map((msg) => (
                    <div key={msg.id} className={cn("flex items-end gap-3 w-full", msg.role === 'user' ? 'justify-end' : 'justify-start')}>
                    {msg.role === 'model' && <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground flex-shrink-0"><Sparkles size={20} /></div>}
                    
                    <div className={cn("max-w-xl p-3 rounded-2xl shadow-sm", msg.role === 'user' ? 'bg-primary text-primary-foreground rounded-br-none' : 'bg-background text-foreground rounded-bl-none')}>
                        {msg.content && <p className="whitespace-pre-wrap">{msg.content}</p>}
                        {msg.imageUrl && (
                            <div className="mt-2">
                                <Image src={msg.imageUrl} alt="Uploaded content" width={200} height={200} className="rounded-lg" />
                            </div>
                        )}
                    </div>

                    {msg.role === 'user' && <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-muted-foreground font-bold flex-shrink-0">{userAvatarInitial}</div>}
                    </div>
                ))}
                {isLoading && (
                    <div className="flex items-end gap-3 justify-start">
                        <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground flex-shrink-0"><Sparkles size={20} /></div>
                        <div className="max-w-xl p-3 rounded-2xl bg-background text-foreground rounded-bl-none flex items-center gap-2 shadow-sm">
                            <Loader2 className="h-5 w-5 animate-spin" />
                            <p>جاري الكتابة...</p>
                        </div>
                    </div>
                )}
            </div>
        </ScrollArea>

        <div className="p-4 border-t bg-background/95 rounded-b-lg shrink-0">
            {imagePreview && (
            <div className="relative w-24 h-24 mb-2 p-1 border rounded-md">
                <Image src={imagePreview} alt="Preview" layout="fill" className="object-cover rounded" />
                <button onClick={() => { setImageFile(null); setImagePreview(null); }} className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full h-6 w-6 text-xs">X</button>
            </div>
            )}
            <div className="relative">
            <Textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } }}
                placeholder="اسأل عن أي شيء يخص المتجر..."
                className="w-full rounded-full p-4 pr-24 text-base resize-none"
                rows={1}
                disabled={isLoading}
            />
            <div className="absolute top-1/2 -translate-y-1/2 left-3 flex gap-1">
                <Button type="button" size="icon" variant="ghost" onClick={() => fileInputRef.current?.click()} disabled={isLoading}>
                <Paperclip />
                </Button>
                <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" />
                <Button type="submit" size="icon" className="rounded-full" onClick={handleSendMessage} disabled={isLoading || (!input.trim() && !imageFile)}>
                {isLoading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Send />}
                </Button>
            </div>
            </div>
        </div>
    </div>
  );
}
