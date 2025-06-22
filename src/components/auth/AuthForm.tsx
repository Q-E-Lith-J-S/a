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
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [weakPasswordConfirmed, setWeakPasswordConfirmed] = useState(false); // State for weak password confirmation
  const { loginWithEmail, signupWithEmail } = useAuth();
  const { toast } = useToast();

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPassword(e.target.value);
    setWeakPasswordConfirmed(false); // Reset confirmation when password changes
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    const dummyEmail = `${username}@${DUMMY_DOMAIN}`;

    if (mode === 'login') {
      await loginWithEmail(dummyEmail, password);
    } else {
      // Show a warning for weak passwords but allow submission on the second attempt
      if (password.length < 6 && !weakPasswordConfirmed) {
        toast({
          title: "تحذير: كلمة المرور ضعيفة",
          description: "كلمة المرور قصيرة جدًا. اضغط على 'إنشاء الحساب' مرة أخرى للتأكيد والمتابعة.",
          variant: "default", // Use default variant for a warning, not destructive
          duration: 6000,
        });
        setWeakPasswordConfirmed(true);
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
      
      if (phone.trim() && !/^07[0-9]{9}$/.test(phone.trim())) {
        toast({
            title: "خطأ في رقم الهاتف",
            description: "الرجاء إدخال رقم هاتف عراقي صالح (يبدأ بـ 07 ويتكون من 11 رقماً).",
            variant: "destructive"
        });
        setIsLoading(false);
        return;
      }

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
                onChange={(e) => setUsername(e.target.value)}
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
                onChange={handlePasswordChange}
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
