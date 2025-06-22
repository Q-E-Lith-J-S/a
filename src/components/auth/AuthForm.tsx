'use client';

import type React from 'react';
import { useState } from 'react';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import Link from 'next/link';
import { useAuth } from '@/contexts/AuthContext';
import { Loader2 } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface AuthFormProps {
  mode: 'login' | 'signup';
}

const DUMMY_DOMAIN = "ledger.app"; // Domain for constructing dummy emails

export default function AuthForm({ mode }: AuthFormProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState(''); // New state
  const [phone, setPhone] = useState(''); // New state
  const [isLoading, setIsLoading] = useState(false);
  const { loginWithEmail, signupWithEmail } = useAuth();
  const { toast } = useToast();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    const dummyEmail = `${username}@${DUMMY_DOMAIN}`;

    if (mode === 'login') {
      await loginWithEmail(dummyEmail, password);
    } else {
      if (password.length < 6) {
        toast({
          title: "كلمة المرور ضعيفة",
          description: "يجب أن تتكون كلمة المرور من 6 أحرف على الأقل.",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      if (password !== confirmPassword) {
        toast({
          title: "خطأ",
          description: "كلمتا المرور غير متطابقتين!",
          variant: "destructive",
        });
        setIsLoading(false);
        return;
      }
      // New phone validation
      if (phone.trim() && !/^07[0-9]{9}$/.test(phone.trim())) {
        toast({
            title: "خطأ في رقم الهاتف",
            description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).",
            variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

      // Pass the new fields to signupWithEmail
      await signupWithEmail(dummyEmail, password, username, fullName, phone); 
    }
    setIsLoading(false);
  };

  return (
    <div className="flex items-center justify-center min-h-screen bg-background p-4">
      <Card className="w-full max-w-md shadow-2xl">
        <CardHeader className="text-center">
          <CardTitle className="text-3xl font-bold font-headline">
            {mode === 'login' ? 'تسجيل الدخول' : 'إنشاء حساب جديد'}
          </CardTitle>
          <CardDescription>
            {mode === 'login' ? 'مرحباً بعودتك! أدخل بياناتك للمتابعة.' : 'أنشئ حسابك للبدء في إدارة أعمالك.'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div className="space-y-2">
                  <Label htmlFor="fullName">الاسم الكامل <span className="text-red-500">*</span></Label>
                  <Input
                    id="fullName"
                    type="text"
                    placeholder="مثال: ليث علي محمد"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                    className="text-lg"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">رقم الهاتف <span className="text-red-500">*</span></Label>
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="07xxxxxxxxx"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                    className="text-lg"
                  />
                </div>
              </>
            )}
            <div className="space-y-2">
              <Label htmlFor="username">اسم المستخدم <span className="text-red-500">*</span></Label>
              <Input
                id="username"
                type="text"
                placeholder="مثال: laith_ali" 
                value={username}
                onChange={(e) => setUsername(e.target.value.trim())}
                required
                className="text-lg"
                autoCapitalize="none"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">كلمة المرور <span className="text-red-500">*</span></Label>
              <Input
                id="password"
                type="password"
                placeholder="********"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="text-lg"
              />
            </div>
            {mode === 'signup' && (
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">تأكيد كلمة المرور <span className="text-red-500">*</span></Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  placeholder="********"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="text-lg"
                />
              </div>
            )}
            <Button type="submit" className="w-full text-lg py-3" disabled={isLoading || (mode === 'signup' && (!username || !fullName || !phone))}>
              {isLoading && <Loader2 className="me-2 h-5 w-5 animate-spin" />}
              {mode === 'login' ? 'تسجيل الدخول' : 'إنشاء الحساب'}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex justify-center">
          {mode === 'login' ? (
            <p className="text-sm">
              ليس لديك حساب؟{' '}
              <Link href="/signup" className="font-semibold text-primary hover:underline">
                أنشئ حسابًا
              </Link>
            </p>
          ) : (
            <p className="text-sm">
              لديك حساب بالفعل؟{' '}
              <Link href="/login" className="font-semibold text-primary hover:underline">
                سجل الدخول
              </Link>
            </p>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
