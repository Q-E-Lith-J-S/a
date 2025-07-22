
'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { Store, ApiKey } from '@/types';
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Loader2, Trash2, KeyRound, Copy, Check, Eye, EyeOff } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../ui/alert-dialog';
import { Separator } from '../ui/separator';

interface ApiKeysManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  store: Store;
}

export default function ApiKeysManagerModal({ isOpen, onClose, store }: ApiKeysManagerModalProps) {
  const { getApiKeys, generateApiKey, deleteApiKey } = useAuth();
  const { toast } = useToast();
  
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  
  const [generatedKey, setGeneratedKey] = useState<string | null>(null);
  const [isKeyVisible, setIsKeyVisible] = useState(false);
  const [copied, setCopied] = useState(false);

  const fetchKeys = useCallback(async () => {
    if (!isOpen) return;
    setIsLoading(true);
    const fetchedKeys = await getApiKeys(store.id);
    setKeys(fetchedKeys);
    setIsLoading(false);
  }, [store.id, getApiKeys, isOpen]);

  useEffect(() => {
    fetchKeys();
  }, [fetchKeys]);

  const handleGenerateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) {
      toast({ title: "خطأ", description: "الرجاء إدخال اسم للمفتاح.", variant: "destructive" });
      return;
    }
    setIsGenerating(true);
    const newKeyValue = await generateApiKey(store.id, newKeyName.trim());
    if (newKeyValue) {
      setGeneratedKey(newKeyValue);
      setNewKeyName('');
      await fetchKeys();
    }
    setIsGenerating(false);
  };
  
  const handleDeleteKey = async (keyId: string) => {
    const success = await deleteApiKey(keyId);
    if(success) {
        await fetchKeys();
    }
  };

  const handleCopy = () => {
    if (generatedKey) {
      navigator.clipboard.writeText(generatedKey);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };
  
  const closeKeyDialog = () => {
    setGeneratedKey(null);
    setIsKeyVisible(false);
    setCopied(false);
  };


  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose} dir="rtl">
        <DialogContent className="sm:max-w-2xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle>إدارة مفاتيح API لمتجر: {store.name}</DialogTitle>
            <DialogDescription>
              استخدم هذه المفاتيح للوصول إلى بيانات متجرك برمجيًا من تطبيقات أخرى. تعامل معها بسرية تامة.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <h3 className="font-semibold">المفاتيح الحالية:</h3>
            <ScrollArea className="h-48 border rounded-md p-2">
              {isLoading ? (
                <div className="flex items-center justify-center h-full">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : keys.length > 0 ? (
                <ul className="space-y-2">
                  {keys.map(key => (
                    <li key={key.id} className="flex items-center justify-between p-2 bg-muted/50 rounded-md">
                      <div>
                        <p className="font-semibold">{key.name}</p>
                        <p className="text-xs text-muted-foreground">
                          يبدأ بـ: <span className="font-mono">{key.firstChars}...</span> - أُنشئ في: {new Date(key.createdAt).toLocaleDateString('ar-EG')}
                        </p>
                      </div>
                      <Button variant="destructive" size="sm" onClick={() => handleDeleteKey(key.id)}>
                        <Trash2 className="ms-1 h-4 w-4" /> حذف
                      </Button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-center text-muted-foreground py-4">لا توجد مفاتيح API حالية.</p>
              )}
            </ScrollArea>
            
            <Separator />
            
            <h3 className="font-semibold">إنشاء مفتاح جديد:</h3>
            <form onSubmit={handleGenerateKey} className="flex items-end gap-2">
              <div className="flex-grow">
                <Label htmlFor="key-name">اسم المفتاح (للتوضيح)</Label>
                <Input
                  id="key-name"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  placeholder="مثال: سكربت التقارير اليومية"
                />
              </div>
              <Button type="submit" disabled={isGenerating}>
                {isGenerating ? <Loader2 className="ms-2 h-4 w-4 animate-spin" /> : <KeyRound className="ms-2 h-4 w-4" />}
                إنشاء مفتاح
              </Button>
            </form>
          </div>
          
          <DialogFooter className="pt-4 border-t">
            <DialogClose asChild><Button type="button" variant="outline">إغلاق</Button></DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {generatedKey && (
        <AlertDialog open={!!generatedKey} onOpenChange={closeKeyDialog}>
            <AlertDialogContent dir='rtl'>
                <AlertDialogHeader>
                    <AlertDialogTitle>تم إنشاء مفتاح API بنجاح!</AlertDialogTitle>
                    <AlertDialogDescription className='text-red-600 font-bold py-2'>
                        هذه هي المرة الوحيدة التي سيتم فيها عرض هذا المفتاح. قم بنسخه وحفظه في مكان آمن فورًا. إذا فقدته، ستحتاج إلى حذفه وإنشاء واحد جديد.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <div className="relative p-4 bg-muted rounded-md font-mono text-sm break-all">
                    {isKeyVisible ? generatedKey : '************************************************************'}
                    <Button variant="ghost" size="icon" className="absolute top-2 left-2 h-6 w-6" onClick={() => setIsKeyVisible(!isKeyVisible)}>
                       {isKeyVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </Button>
                </div>
                 <AlertDialogFooter>
                    <Button variant="secondary" onClick={handleCopy} className="flex items-center gap-2">
                        {copied ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
                        {copied ? 'تم النسخ!' : 'نسخ المفتاح'}
                    </Button>
                    <AlertDialogAction onClick={closeKeyDialog}>فهمت، إغلاق</AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
      )}

    </>
  );
}
