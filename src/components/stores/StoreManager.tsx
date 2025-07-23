
'use client';

import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { useRouter, usePathname } from 'next/navigation'; 
import { Loader2, Store as StoreIcon, PlusCircle, CheckCircle, LogIn, Copy, Eye, EyeOff, Edit, Trash2, Settings2, UserMinus, LogOut as UserLogOutIcon, KeyRound, DatabaseZap } from 'lucide-react'; 
import type { Store } from '@/types';
import { Separator } from '@/components/ui/separator';
import ConfirmDeleteDialog from '../shared/confirm-delete-dialog';
import EditStoreDetailsModal from './EditStoreDetailsModal';
import ManageStoreMembersModal from './ManageStoreMembersModal';
import ApiKeysManagerModal from './ApiKeysManagerModal'; 
import { Textarea } from '../ui/textarea';
import { useToast } from '@/hooks/use-toast';
import { db } from '@/lib/firebase';
import { collection, writeBatch, serverTimestamp, doc } from 'firebase/firestore';

// Hardcoded product data for migration
const productsToMigrate = [
    {'id': 1, 'name': 'بلانك', 'size': '1/1', 'note': '20 سم', 'quantity': '16', 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 2, 'name': 'بلانك', 'size': '1/1', 'note': '15 سم', 'quantity': '34', 'buy_price': 5000.0, 'client_price': 8000.0, 'customer_price': 12500.0},
    {'id': 3, 'name': 'بلانك', 'size': '1/1', 'note': '6.5 سم', 'quantity': '19', 'buy_price': 3500.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 4, 'name': 'بلانك', 'size': '1/1', 'note': '10 سم', 'quantity': '21', 'buy_price': 4800.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 5, 'name': 'بلانك', 'size': '1/1', 'note': '2.5 سم (شطح)', 'quantity': '32', 'buy_price': 2800.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 6, 'name': 'بلانك', 'size': '1/2', 'note': '15 سم (أبو النص)', 'quantity': '2', 'buy_price': 3800.0, 'client_price': 6500.0, 'customer_price': 9000.0},
    {'id': 7, 'name': 'بلانك', 'size': '1/2', 'note': '10 سم (أبو النص)', 'quantity': '26', 'buy_price': 3300.0, 'client_price': 5500.0, 'customer_price': 7500.0},
    {'id': 8, 'name': 'بلانك', 'size': '1/2', 'note': '5 أو 6.5 سم (أبو النص)', 'quantity': '55', 'buy_price': 2500.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 9, 'name': 'بلانك', 'size': '1/3', 'note': '15 سم (أبو الثلث)', 'quantity': '35', 'buy_price': 3200.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 10, 'name': 'بلانك', 'size': '1/3', 'note': '10 سم (أبو الثلث)', 'quantity': '24', 'buy_price': 2400.0, 'client_price': 4500.0, 'customer_price': 7000.0},
    {'id': 11, 'name': 'بلانك', 'size': '1/3', 'note': '6.5 سم (أبو الثلث)', 'quantity': '65', 'buy_price': 1900.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 12, 'name': 'بلانك', 'size': '1/4', 'note': '15 سم (أبو الربع)', 'quantity': '88', 'buy_price': 2400.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 13, 'name': 'بلانك', 'size': '1/4', 'note': '10 سم (أبو الربع)', 'quantity': '87', 'buy_price': 1900.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 14, 'name': 'بلانك', 'size': '1/4', 'note': '6.5 سم (أبو الربع)', 'quantity': '78', 'buy_price': 1600.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 15, 'name': 'قبق بلانك', 'size': '1/1', 'note': null, 'quantity': '30', 'buy_price': 2250.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 16, 'name': 'قبق بلانك', 'size': '1/2', 'note': 'أبو النص', 'quantity': '21', 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 17, 'name': 'قبق بلانك', 'size': '1/3', 'note': 'أبو الثلث', 'quantity': '61', 'buy_price': 1250.0, 'client_price': 2500.0, 'customer_price': 3500.0},
    {'id': 18, 'name': 'قبق بلانك', 'size': '1/4', 'note': 'أبو الربع', 'quantity': '58', 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 19, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '15 سم', 'quantity': '22', 'buy_price': 6000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 20, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '10 سم', 'quantity': '30', 'buy_price': 5500.0, 'client_price': 9000.0, 'customer_price': 12000.0},
    {'id': 21, 'name': 'مصفي بلانك', 'size': '1/1', 'note': '2.5 سم', 'quantity': '24', 'buy_price': 3800.0, 'client_price': 6500.0, 'customer_price': 9000.0},
    {'id': 22, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '15 سم (أبو النص)', 'quantity': '48', 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 23, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '10 سم (أبو النص)', 'quantity': '68', 'buy_price': 3500.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 24, 'name': 'مصفي بلانك', 'size': '1/2', 'note': '6.5 سم (أبو النص)', 'quantity': '53', 'buy_price': 3350.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 43, 'name': 'سكين كص منجل 16 إنج', 'size': '—', 'note': '—', 'quantity': '11', 'buy_price': 5500.0, 'client_price': 11000.0, 'customer_price': 15000.0},
    {'id': 44, 'name': 'سكين كص منجل 14 إنج', 'size': '—', 'note': '—', 'quantity': '11', 'buy_price': 5000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 45, 'name': 'سكين كص أم التاج أصلي 16 إنج', 'size': '—', 'note': '—', 'quantity': '11', 'buy_price': 11250.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 46, 'name': 'سكين كص سويسري (أصلي)', 'size': '—', 'note': '—', 'quantity': '9', 'buy_price': 15000.0, 'client_price': 23000.0, 'customer_price': 35000.0},
    {'id': 47, 'name': 'سكين كص سويسري (عادي أم الطير)', 'size': '—', 'note': '—', 'quantity': '3', 'buy_price': 5000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 48, 'name': 'سكين كص برازيلي (ترمنتينا)', 'size': '—', 'note': '—', 'quantity': '12', 'buy_price': 4000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 49, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 10 إنج', 'size': '—', 'note': '—', 'quantity': '10', 'buy_price': 6000.0, 'client_price': 8000.0, 'customer_price': 12000.0},
    {'id': 50, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 8 إنج', 'size': '—', 'note': '—', 'quantity': '10', 'buy_price': 4500.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 51, 'name': 'سكين مطبخ برازيلي (ترمنتينا) 6 إنج', 'size': '—', 'note': '—', 'quantity': '10', 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 52, 'name': 'سكين مطبخ ألماني 5 إنج', 'size': '—', 'note': '—', 'quantity': '11', 'buy_price': 1750.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 53, 'name': 'سكين مطبخ ألماني 6 إنج', 'size': '—', 'note': '—', 'quantity': '12', 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 54, 'name': 'سكين مطبخ ألماني 7 إنج', 'size': '—', 'note': '—', 'quantity': '12', 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 7000.0},
    {'id': 56, 'name': 'سكين مطبخ ألماني 8 إنج', 'size': '—', 'note': '—', 'quantity': '11', 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 57, 'name': 'سكين مطبخ ألماني 10 إنج', 'size': '—', 'note': '—', 'quantity': '8', 'buy_price': 3750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 78, 'name': 'سكين مطبخ ألماني 12 إنج', 'size': '—', 'note': '—', 'quantity': '7', 'buy_price': 5500.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 79, 'name': 'سكين گراب أم الجيب 4.5 إنج', 'size': '4.5 إنج', 'note': '—', 'quantity': '2', 'buy_price': 5250.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 80, 'name': 'سكين قصاب', 'size': null, 'note': null, 'quantity': '10', 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 8000.0},
    {'id': 81, 'name': 'سكين ملوخية', 'size': null, 'note': null, 'quantity': '9', 'buy_price': 4500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 82, 'name': 'الطبر', 'size': null, 'note': null, 'quantity': '6', 'buy_price': 15000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 83, 'name': 'فرچة سيليكون كبيرة – لون أبيض', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 2750.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 84, 'name': 'فرچة سيليكون برتقالي (صمون)', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 85, 'name': 'فرچة سيليكون أصفر (معجنات)', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 86, 'name': 'جفجير أعوج طويل', 'size': null, 'note': null, 'quantity': '❓', 'buy_price': 2500.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 87, 'name': 'جفجير يد خشب – 64 سم', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 88, 'name': 'جمجة ثقب أعوج', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 2000.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 89, 'name': 'جمچة أعوج طويل', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 2500.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 90, 'name': 'جمچة أعوج قديم', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 3250.0, 'client_price': 5000.0, 'customer_price': 7000.0},
    {'id': 91, 'name': 'خاشوكة مقبلات كبيرة (ثقب أعوج أصلي)', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 2000.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 92, 'name': 'خاشوكة مقبلات صغيرة (سياحي)', 'size': null, 'note': null, 'quantity': '36', 'buy_price': 750.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 93, 'name': 'ملعقة خشب أبيض طويل', 'size': null, 'note': null, 'quantity': '10', 'buy_price': 1250.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 94, 'name': 'مبرد يد أبيض (ترمنتينا) – صغير', 'size': null, 'note': null, 'quantity': '10', 'buy_price': 4500.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 95, 'name': 'مبرد يد أبيض (ترمنتينا) – كبير', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 5000.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 96, 'name': 'مبرد يد أسود – كبير', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 5000.0, 'client_price': 7500.0, 'customer_price': 10000.0},
    {'id': 97, 'name': 'قاطعة بيتزا كبيرة (ترمنتينا)', 'size': null, 'note': null, 'quantity': '10', 'buy_price': 3750.0, 'client_price': 5000.0, 'customer_price': 8000.0},
    {'id': 98, 'name': 'ملقط أسود مقرنص – كبير', 'size': null, 'note': null, 'quantity': '11', 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 99, 'name': 'ملقط أسود مقرنص – صغير', 'size': null, 'note': null, 'quantity': '11', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 100, 'name': 'ملقط أحمر مقرنص – كبير', 'size': null, 'note': null, 'quantity': '12', 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 101, 'name': 'ملقط أحمر مقرنص – صغير', 'size': null, 'note': null, 'quantity': '6', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 102, 'name': 'ملقط أحمر صغير مثقب', 'size': null, 'note': null, 'quantity': '3', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 103, 'name': 'ملقط شيف – شاهين', 'size': null, 'note': null, 'quantity': '9', 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 6000.0},
    {'id': 104, 'name': 'قطّاعة عجين بلاستك', 'size': null, 'note': null, 'quantity': '8', 'buy_price': 600.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 105, 'name': 'قشارة بطاطا يدوي', 'size': null, 'note': null, 'quantity': '11', 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 106, 'name': 'صينية ألمنيوم', 'size': '60×40', 'note': '5 سم', 'quantity': '13', 'buy_price': 6500.0, 'client_price': 9000.0, 'customer_price': 15000.0},
    {'id': 107, 'name': 'صينية ألمنيوم', 'size': '60×40', 'note': '3 سم', 'quantity': '15', 'buy_price': 6000.0, 'client_price': 9000.0, 'customer_price': 12000.0},
    {'id': 108, 'name': 'صينية ستيل', 'size': '60×40', 'note': '5 سم', 'quantity': '15', 'buy_price': 2700.0, 'client_price': 5000.0, 'customer_price': 10000.0},
    {'id': 109, 'name': 'صينية تقديم أصفر', 'size': null, 'note': null, 'quantity': '30', 'buy_price': 2033.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 110, 'name': 'صينية تقديم أزرق', 'size': null, 'note': null, 'quantity': '15', 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 111, 'name': 'صينية تقديم أحمر', 'size': null, 'note': null, 'quantity': '34', 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 112, 'name': 'صينية تقديم أسود', 'size': null, 'note': null, 'quantity': '0', 'buy_price': 2200.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 113, 'name': 'مصب حلويات (قمع مخروطي ستيل)', 'size': null, 'note': 'قابل للتفاوض حتى 15000 دينار', 'quantity': '9', 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 114, 'name': 'قاعدة بطل كچب (أحمر وأسود)', 'size': null, 'note': null, 'quantity': '5', 'buy_price': 13000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 115, 'name': 'سلة فنكر صناعي – يد زرقاء – 20×28 سم', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 116, 'name': 'سلة فنكر صناعي – يد زرقاء – 33.5×16.5 سم', 'size': 'None', 'note': 'None', 'quantity': '18', 'buy_price': 10300.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 117, 'name': 'سلة فنكر عادي – يد سوداء – 19×24 سم', 'size': 'None', 'note': 'None', 'quantity': '30', 'buy_price': 5800.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 118, 'name': 'سلة فنكر 8 لتر – يد حمراء – 30×25 سم', 'size': 'None', 'note': 'None', 'quantity': '8', 'buy_price': 13500.0, 'client_price': 17000.0, 'customer_price': 25000.0},
    {'id': 119, 'name': 'سلة فنكر شبح – يد حمراء – 44.5×33.5 سم', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 17600.0, 'client_price': 25000.0, 'customer_price': 35000.0},
    {'id': 120, 'name': 'سلة كنتاكي – طابق واحد', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 29750.0, 'client_price': 55000.0, 'customer_price': 65000.0},
    {'id': 121, 'name': 'سلة كنتاكي – ثلاث طوابق', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 51600.0, 'client_price': 75000.0, 'customer_price': 85000.0},
    {'id': 122, 'name': 'شفرة صاج صغير', 'size': null, 'note': null, 'quantity': '8', 'buy_price': 834.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 123, 'name': 'شفرة عقرب يدة ألوان', 'size': null, 'note': null, 'quantity': '11', 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 124, 'name': 'شفرة عقرب يدة خشب صغيرة', 'size': null, 'note': null, 'quantity': '9', 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 125, 'name': 'شفرة عقرب يدة خشب كبيرة', 'size': null, 'note': null, 'quantity': '8', 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 126, 'name': 'شفرة برازيلي ترمنتينا', 'size': null, 'note': null, 'quantity': '11', 'buy_price': 4500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 127, 'name': 'شفرة ألماني (أم التاج) كبيرة', 'size': null, 'note': null, 'quantity': '5', 'buy_price': 3750.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 128, 'name': 'شفرة ألماني (أم التاج) صغيرة', 'size': null, 'note': null, 'quantity': '6', 'buy_price': 3750.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 129, 'name': 'قطاعة عجين ستيل برازيلي (ترمنتينا)', 'size': null, 'note': null, 'quantity': '8', 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 130, 'name': 'حجر ألماني زيتي', 'size': 'None', 'note': 'None', 'quantity': '16', 'buy_price': 5000.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 131, 'name': 'حجر ألماني مائي (منجل)', 'size': 'None', 'note': 'None', 'quantity': '8', 'buy_price': 1100.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 132, 'name': 'خلاط لبن كبير', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 133, 'name': 'خلاط لبن صغير', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 134, 'name': 'مصفي آذان وسط', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 4000.0},
    {'id': 135, 'name': 'مصفي آذان كبير', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 3000.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 136, 'name': 'مصفي فلافل ناعم 20', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 137, 'name': 'مصفي فلافل ناعم 24', 'size': 'None', 'note': 'None', 'quantity': '5', 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 138, 'name': 'مصفي غطس 26', 'size': 'None', 'note': 'None', 'quantity': '6', 'buy_price': 8000.0, 'client_price': 12000.0, 'customer_price': 15000.0},
    {'id': 139, 'name': 'مصفي غطس 28', 'size': 'None', 'note': 'None', 'quantity': '5', 'buy_price': 8500.0, 'client_price': 12000.0, 'customer_price': 15000.0},
    {'id': 143, 'name': 'مصفي فلافل خشن 22', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 2250.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 148, 'name': 'مصفي فلافل خشن 24', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 152, 'name': 'مصفي فلافل خشن 26', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 2750.0, 'client_price': 6000.0, 'customer_price': 7000.0},
    {'id': 154, 'name': 'مصفي فلافل خشن (أصلي) 28', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 5500.0, 'client_price': 10000.0, 'customer_price': 12000.0},
    {'id': 155, 'name': 'طاوة تيفال 24', 'size': 'None', 'note': 'None', 'quantity': '20', 'buy_price': 8750.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 156, 'name': 'طاوة تيفال 26', 'size': 'None', 'note': 'None', 'quantity': '16', 'buy_price': 10000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 157, 'name': 'طاوة تيفال 28', 'size': 'None', 'note': 'None', 'quantity': '16', 'buy_price': 10500.0, 'client_price': 16000.0, 'customer_price': 20000.0},
    {'id': 159, 'name': 'بطالة كچب لون أصفر', 'size': 'None', 'note': 'None', 'quantity': '7', 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 160, 'name': 'بطالة كچب لون أحمر', 'size': 'None', 'note': 'None', 'quantity': '15', 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 161, 'name': 'بطالة كچب لون أبيض', 'size': 'None', 'note': 'None', 'quantity': '31', 'buy_price': 910.0, 'client_price': 1250.0, 'customer_price': 2000.0},
    {'id': 162, 'name': 'جرس أوردر', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 1750.0, 'client_price': 3000.0, 'customer_price': 5000.0},
    {'id': 163, 'name': 'كب كيك ألمنيوم', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 164, 'name': 'كب كيك تيفال صغير', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 750.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 165, 'name': 'كب كيك تيفال وسط', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 166, 'name': 'كب كيك تيفال كبير', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 1000.0, 'client_price': 2000.0, 'customer_price': 3000.0},
    {'id': 167, 'name': 'مكيالة ستيل عادي صغير', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 400.0, 'client_price': 700.0, 'customer_price': 1000.0},
    {'id': 168, 'name': 'مكيالة ستيل عادي وسط', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 800.0, 'client_price': 1400.0, 'customer_price': 2000.0},
    {'id': 169, 'name': 'مكيالة ستيل عادي كبير', 'size': 'None', 'note': 'None', 'quantity': '1', 'buy_price': 1200.0, 'client_price': 2100.0, 'customer_price': 3000.0},
    {'id': 170, 'name': 'مكيالة ستيل عادي كبير جداً', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 1600.0, 'client_price': 2800.0, 'customer_price': 4000.0},
    {'id': 171, 'name': 'مصفي لحم مثرامة 22 فتحة 3.5ملم', 'size': 'None', 'note': 'None', 'quantity': '6', 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 172, 'name': 'مصفي لحم مثرامة 22 فتحة 4.5ملم', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 173, 'name': 'مصفي لحم مثرامة 22 فتحة 6ملم', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 7500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 174, 'name': 'مصفي لحم مثرامة 32 فتحة 3.5ملم', 'size': 'None', 'note': 'None', 'quantity': '6', 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 175, 'name': 'مصفي لحم مثرامة 32 فتحة 4.5ملم', 'size': 'None', 'note': 'None', 'quantity': '10', 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 176, 'name': 'مصفي لحم مثرامة 32 فتحة 6ملم', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 177, 'name': 'مصفي لحم مثرامة 32 فتحة 8ملم', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 9500.0, 'client_price': 13000.0, 'customer_price': 15000.0},
    {'id': 178, 'name': 'مملحة ستيل فر صغير', 'size': 'None', 'note': 'None', 'quantity': '15', 'buy_price': 400.0, 'client_price': 700.0, 'customer_price': 1000.0},
    {'id': 182, 'name': 'مملحة ستيل فر وسط', 'size': 'None', 'note': 'None', 'quantity': '15', 'buy_price': 800.0, 'client_price': 1400.0, 'customer_price': 2000.0},
    {'id': 183, 'name': 'مملحة ستيل فر كبير', 'size': 'None', 'note': 'None', 'quantity': '14', 'buy_price': 1200.0, 'client_price': 2100.0, 'customer_price': 3000.0},
    {'id': 184, 'name': 'مملحة ستيل فر كبير جدا', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 1600.0, 'client_price': 2800.0, 'customer_price': 4000.0},
    {'id': 185, 'name': 'مملحة زجاج فر كبير', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 750.0, 'client_price': 1500.0, 'customer_price': 2000.0},
    {'id': 186, 'name': 'مملحة زجاج فر صغير', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 600.0, 'client_price': 1000.0, 'customer_price': 1500.0},
    {'id': 187, 'name': 'صينية ألمنيوم 60x80 عمق 3 سم', 'size': 'None', 'note': 'None', 'quantity': '13', 'buy_price': 15000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 188, 'name': 'صينية ألمنيوم مثقبة 60x80 عمق 3 سم', 'size': 'None', 'note': 'None', 'quantity': '13', 'buy_price': 15400.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 189, 'name': 'صينية عنب 32 سم', 'size': 'None', 'note': 'None', 'quantity': '120', 'buy_price': 425.0, 'client_price': 750.0, 'customer_price': 1000.0},
    {'id': 190, 'name': 'صينية بيتزا 26', 'size': '26', 'note': 'بيتزا', 'quantity': '47', 'buy_price': 1200.0, 'client_price': 2000.0, 'customer_price': 3500.0},
    {'id': 191, 'name': 'صينية بيتزا 29', 'size': '29', 'note': 'بيتزا', 'quantity': '78', 'buy_price': 1360.0, 'client_price': 3000.0, 'customer_price': 4000.0},
    {'id': 192, 'name': 'صينية بيتزا 32', 'size': '32', 'note': 'بيتزا', 'quantity': '11', 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4500.0},
    {'id': 193, 'name': 'صينية بيتزا 36', 'size': '36', 'note': 'بيتزا', 'quantity': '20', 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 194, 'name': 'جدر ستيل يدة ذهبية 30', 'size': '30', 'note': 'سيت', 'quantity': '1', 'buy_price': 18000.0, 'client_price': 23000.0, 'customer_price': 30000.0},
    {'id': 195, 'name': 'جدر ستيل يدة ذهبية 35', 'size': '35', 'note': 'سيت', 'quantity': '1', 'buy_price': 20000.0, 'client_price': 28000.0, 'customer_price': 45000.0},
    {'id': 196, 'name': 'جدر ستيل يدة ذهبية 40', 'size': '40', 'note': 'سيت', 'quantity': '1', 'buy_price': 22000.0, 'client_price': 33000.0, 'customer_price': 55000.0},
    {'id': 197, 'name': 'جدر ستيل يدة ذهبية 45', 'size': '45', 'note': 'سيت', 'quantity': '1', 'buy_price': 24000.0, 'client_price': 37000.0, 'customer_price': 60000.0},
    {'id': 198, 'name': 'جدر ستيل يدة ذهبية 50', 'size': '50', 'note': 'سيت', 'quantity': '1', 'buy_price': 28000.0, 'client_price': 45000.0, 'customer_price': 70000.0},
    {'id': 199, 'name': 'جدر ستيل يدة ذهبية 60', 'size': '60', 'note': 'سيت', 'quantity': '1', 'buy_price': 33000.0, 'client_price': 50000.0, 'customer_price': 75000.0},
    {'id': 200, 'name': 'جدرية ألمنيوم 20', 'size': '20', 'note': 'سيت', 'quantity': '1', 'buy_price': 4000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 201, 'name': 'جدرية ألمنيوم 24', 'size': '24', 'note': 'سيت', 'quantity': '1', 'buy_price': 5500.0, 'client_price': 8250.0, 'customer_price': 11000.0},
    {'id': 202, 'name': 'جدرية ألمنيوم 28', 'size': '28', 'note': 'سيت', 'quantity': '1', 'buy_price': 7000.0, 'client_price': 10500.0, 'customer_price': 14000.0},
    {'id': 203, 'name': 'جدرية ألمنيوم 32', 'size': '32', 'note': 'سيت', 'quantity': '1', 'buy_price': 8000.0, 'client_price': 12000.0, 'customer_price': 16000.0},
    {'id': 204, 'name': 'جدرية ألمنيوم 36', 'size': '36', 'note': 'سيت', 'quantity': '1', 'buy_price': 9500.0, 'client_price': 13750.0, 'customer_price': 19000.0},
    {'id': 205, 'name': 'جدرية ألمنيوم 40', 'size': '40', 'note': 'سيت', 'quantity': '1', 'buy_price': 11000.0, 'client_price': 15500.0, 'customer_price': 20000.0},
    {'id': 218, 'name': 'مطرقة لحم صغير مربعة', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 2250.0, 'client_price': 3625.0, 'customer_price': 5000.0},
    {'id': 219, 'name': 'مطرقة لحم كبيرة دائرية', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 5500.0, 'client_price': 7750.0, 'customer_price': 10000.0},
    {'id': 220, 'name': 'تختة بيتزا خشب دائري كبير', 'size': 'None', 'note': 'None', 'quantity': '20', 'buy_price': 3400.0, 'client_price': 5200.0, 'customer_price': 7000.0},
    {'id': 221, 'name': 'تختة بيتزا خشب دائري صغير', 'size': 'None', 'note': 'None', 'quantity': '20', 'buy_price': 3000.0, 'client_price': 4500.0, 'customer_price': 6000.0},
    {'id': 222, 'name': 'قداحة ياباني صغير', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 1500.0, 'client_price': 2250.0, 'customer_price': 3000.0},
    {'id': 224, 'name': 'كرك بيتزا طويل ثلاثي مثقب', 'size': 'None', 'note': 'None', 'quantity': '10', 'buy_price': 13540.0, 'client_price': 18000.0, 'customer_price': 20000.0},
    {'id': 225, 'name': 'كرك بيتزا عادي قصير', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 11000.0, 'client_price': 15000.0, 'customer_price': 18000.0},
    {'id': 226, 'name': 'كف مطبخ', 'size': 'None', 'note': 'None', 'quantity': '5', 'buy_price': 3000.0, 'client_price': 7000.0, 'customer_price': 10000.0},
    {'id': 227, 'name': 'مقص دجاج – أحمر', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 228, 'name': 'مقص دجاج – أزرق', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 230, 'name': 'مقص دجاج – أسود', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 2750.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 231, 'name': 'مقص دجاج – خشب', 'size': 'None', 'note': 'None', 'quantity': '3', 'buy_price': 4500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 232, 'name': 'مقشارة بطاطا دائرية', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 3500.0, 'client_price': 7000.0, 'customer_price': 8000.0},
    {'id': 233, 'name': 'بلايس صينية بيتزا', 'size': 'None', 'note': 'None', 'quantity': '8', 'buy_price': 3750.0, 'client_price': 6000.0, 'customer_price': 10000.0},
    {'id': 234, 'name': 'دبوس أوردر', 'size': 'None', 'note': 'None', 'quantity': '24', 'buy_price': 2000.0, 'client_price': 4000.0, 'customer_price': 5000.0},
    {'id': 235, 'name': 'هراسة بطاطا يدوي', 'size': 'None', 'note': 'None', 'quantity': '10', 'buy_price': 2500.0, 'client_price': 5000.0, 'customer_price': 6000.0},
    {'id': 236, 'name': 'تختة دائري صغير', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 40000.0, 'client_price': 60000.0, 'customer_price': 65000.0},
    {'id': 237, 'name': 'تختة دائري كبير', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 50000.0, 'client_price': 70000.0, 'customer_price': 75000.0},
    {'id': 239, 'name': 'تختة مستطيل صغير 30x40', 'size': 'None', 'note': 'None', 'quantity': '6', 'buy_price': 5500.0, 'client_price': 8000.0, 'customer_price': 10000.0},
    {'id': 240, 'name': 'تختة مستطيل وسط 40x60', 'size': 'None', 'note': 'None', 'quantity': '2', 'buy_price': 10800.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 241, 'name': 'تختة مستطيل كبير 50x70', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 17500.0, 'client_price': 25000.0, 'customer_price': 35000.0},
    {'id': 242, 'name': 'طاوة فلافل قياس 47', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 13000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 243, 'name': 'طاوة فلافل قياس 50', 'size': 'None', 'note': 'None', 'quantity': '4', 'buy_price': 15000.0, 'client_price': 25000.0, 'customer_price': 30000.0},
    {'id': 244, 'name': 'طاوة فلافل قياس 55', 'size': 'None', 'note': 'None', 'quantity': '3', 'buy_price': 17000.0, 'client_price': 30000.0, 'customer_price': 35000.0},
    {'id': 245, 'name': 'صينية بيتزا قياس 26', 'size': 'None', 'note': 'None', 'quantity': '47', 'buy_price': 1200.0, 'client_price': 2000.0, 'customer_price': 3500.0},
    {'id': 246, 'name': 'صينية بيتزا قياس 29', 'size': 'None', 'note': 'None', 'quantity': '78', 'buy_price': 1360.0, 'client_price': 2750.0, 'customer_price': 4000.0},
    {'id': 247, 'name': 'صينية بيتزا قياس 32', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 1500.0, 'client_price': 3000.0, 'customer_price': 4500.0},
    {'id': 248, 'name': 'صينية بيتزا قياس 36', 'size': 'None', 'note': 'None', 'quantity': '20', 'buy_price': 1750.0, 'client_price': 3500.0, 'customer_price': 5000.0},
    {'id': 249, 'name': 'نجانة ميراد قياس 3٦', 'size': 'None', 'note': 'None', 'quantity': '9', 'buy_price': 3000.0, 'client_price': 5000.0, 'customer_price': 7000.0},
    {'id': 250, 'name': 'نجانة ميراد قياس 3٨', 'size': 'None', 'note': 'None', 'quantity': '10', 'buy_price': 3250.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 251, 'name': 'نجانة ميراد قياس 5٥', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 6000.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 252, 'name': 'نجانة ميراد قياس 6٥', 'size': 'None', 'note': 'None', 'quantity': '11', 'buy_price': 8550.0, 'client_price': 15000.0, 'customer_price': 20000.0},
    {'id': 253, 'name': 'نجانة ميراد قياس 7٠', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 10000.0, 'client_price': 20000.0, 'customer_price': 25000.0},
    {'id': 254, 'name': 'مصفي نجانة ميراد – قياس 3٦', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 3250.0, 'client_price': 6000.0, 'customer_price': 8000.0},
    {'id': 255, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 256, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 257, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
    {'id': 258, 'name': 'مصفي نجانة ميراد – قياس 5٥', 'size': 'None', 'note': 'None', 'quantity': '12', 'buy_price': 7500.0, 'client_price': 10000.0, 'customer_price': 15000.0},
];

export default function StoreManager() {
  const { 
    user, stores, loadingStores, activeStore, setActiveStore, 
    createStore, refreshStores, joinStoreByCode, 
    deleteStore, updateStoreDetails,
    removeUserFromStore, 
    assignUserRole, 
    fetchUsernameByUid,
    leaveStore,
    logoutUser,
  } = useAuth();
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreDescription, setNewStoreDescription] = useState('');
  const [newStoreWelcomeMessage, setNewStoreWelcomeMessage] = useState('');
  const [isCreatingStore, setIsCreatingStore] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [isJoiningStore, setIsJoiningStore] = useState(false);
  const [visibleJoinCodes, setVisibleJoinCodes] = useState<Record<string, boolean>>({});
  const router = useRouter();
  const pathname = usePathname(); 

  const [storeToDelete, setStoreToDelete] = useState<Store | null>(null);
  const [isDeleteConfirmOpen, setIsDeleteConfirmOpen] = useState(false);

  const [storeToEdit, setStoreToEdit] = useState<Store | null>(null);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);

  const [storeToManageMembers, setStoreToManageMembers] = useState<Store | null>(null);
  const [isManageMembersModalOpen, setIsManageMembersModalOpen] = useState(false);

  const [storeToManageApiKeys, setStoreToManageApiKeys] = useState<Store | null>(null);
  const [isApiKeysModalOpen, setIsApiKeysModalOpen] = useState(false);

  const [storeToLeave, setStoreToLeave] = useState<Store | null>(null);
  const [isLeaveConfirmOpen, setIsLeaveConfirmOpen] = useState(false);

  const [isMigrating, setIsMigrating] = useState(false);
  const [migrationStoreId, setMigrationStoreId] = useState<string | null>(null);
  const { toast } = useToast();

  useEffect(() => {
    if (isManageMembersModalOpen && storeToManageMembers && stores.length > 0) {
      const latestStoreData = stores.find(s => s.id === storeToManageMembers.id);
      if (latestStoreData) {
        const permissionsChanged = JSON.stringify(latestStoreData.memberPermissions || {}) !== JSON.stringify(storeToManageMembers.memberPermissions || {});
        const membersChanged = JSON.stringify(latestStoreData.memberIds || []) !== JSON.stringify(storeToManageMembers.memberIds || []);
        const nameChanged = latestStoreData.name !== storeToManageMembers.name;

        if (permissionsChanged || membersChanged || nameChanged) {
          setStoreToManageMembers(latestStoreData);
        }
      } else {
        setIsManageMembersModalOpen(false);
        setStoreToManageMembers(null);
      }
    }
  }, [stores, isManageMembersModalOpen, storeToManageMembers]);


  const handleCreateStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStoreName.trim() || !user) return;
    setIsCreatingStore(true);
    const createdStore = await createStore(newStoreName, newStoreDescription, newStoreWelcomeMessage);
    if (createdStore) {
      setNewStoreName('');
      setNewStoreDescription('');
      setNewStoreWelcomeMessage('');
    }
    setIsCreatingStore(false);
  };

  const handleJoinStore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinCodeInput.trim() || !user) return;
    setIsJoiningStore(true);
    const success = await joinStoreByCode(joinCodeInput);
    if (success) {
      setJoinCodeInput('');
    }
    setIsJoiningStore(false);
  };

  const handleSetStoreActive = (store: Store) => {
    setActiveStore(store); 
    router.push('/'); 
  };
  
  const handleRefreshStores = async () => {
    await refreshStores();
  }

  const toggleJoinCodeVisibility = (storeId: string) => {
    setVisibleJoinCodes(prev => ({ ...prev, [storeId]: !prev[storeId] }));
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text).then(() => {
    }).catch(err => {
      console.error("Failed to copy join code: ", err);
    });
  };

  const openDeleteConfirm = (store: Store) => {
    setStoreToDelete(store);
    setIsDeleteConfirmOpen(true);
  };

  const confirmDelete = async () => {
    if (storeToDelete) {
      await deleteStore(storeToDelete.id);
      setStoreToDelete(null);
    }
    setIsDeleteConfirmOpen(false);
  };

  const openEditModal = (store: Store) => {
    setStoreToEdit(store);
    setIsEditModalOpen(true);
  };

  const handleSaveStoreDetails = async (details: { name: string, description: string, welcomeMessage: string }) => {
    if (storeToEdit) {
      const success = await updateStoreDetails(storeToEdit.id, details);
      if (success) setIsEditModalOpen(false);
    }
  };

  const openManageMembersModal = (store: Store) => {
    setStoreToManageMembers(store);
    setIsManageMembersModalOpen(true);
  };

  const openApiKeysModal = (store: Store) => {
    setStoreToManageApiKeys(store);
    setIsApiKeysModalOpen(true);
  };

  const openLeaveConfirm = (store: Store) => {
    setStoreToLeave(store);
    setIsLeaveConfirmOpen(true);
  };

  const confirmLeaveStore = async () => {
    if (storeToLeave) {
      await leaveStore(storeToLeave.id);
      setStoreToLeave(null);
    }
    setIsLeaveConfirmOpen(false);
  };
  
  const handleMigration = async (storeId: string) => {
    setMigrationStoreId(storeId);
    setIsMigrating(true);
    toast({
      title: 'بدء ترحيل البيانات...',
      description: `سيتم إضافة ${productsToMigrate.length} منتجًا إلى متجر ${stores.find(s => s.id === storeId)?.name}. قد تستغرق هذه العملية بضع دقائق.`,
    });

    try {
      const batch = writeBatch(db);
      const itemsRef = collection(db, 'items');

      productsToMigrate.forEach(product => {
        const docRef = doc(itemsRef); // Create a new document reference with a unique ID

        const measurements_parts: string[] = [];
        const size_val = String(product.size || '').trim();
        const note_val = String(product.note || '').trim();
        if (size_val && size_val.toLowerCase() !== 'none' && size_val !== '—') {
            measurements_parts.push(size_val);
        }
        if (note_val && note_val.toLowerCase() !== 'none' && note_val !== '—') {
            measurements_parts.push(note_val);
        }
        const measurements_str = measurements_parts.length > 0 ? measurements_parts.join(" | ") : null;

        const quantity_str = String(product.quantity || '0').trim();
        let quantity_val = 0;
        if (/\d/.test(quantity_str)) { // Check if there is any digit
            quantity_val = parseInt(quantity_str.replace(/\D/g, ''), 10) || 0;
        }

        const payload = {
            name: String(product.name).trim(),
            purchasePrice: Number(product.buy_price),
            clientSalePrice: Number(product.client_price),
            customerSalePrice: Number(product.customer_price),
            quantityInStock: quantity_val,
            storeId: storeId,
            createdAt: serverTimestamp(),
            imageUrls: [],
            measurements: measurements_str,
        };
        
        batch.set(docRef, payload);
      });

      await batch.commit();

      toast({
        title: '✅ نجاح',
        description: 'تم ترحيل جميع المنتجات بنجاح!',
      });
    } catch (error) {
      console.error("Migration failed: ", error);
      toast({
        title: '🔴 فشل الترحيل',
        description: `حدث خطأ أثناء عملية الترحيل: ${(error as Error).message}`,
        variant: 'destructive',
      });
    } finally {
      setIsMigrating(false);
      setMigrationStoreId(null);
    }
  };


  if (loadingStores && !stores.length) { 
    return (
      <div className="flex justify-center items-center min-h-screen">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
        <p className="ms-3 text-xl">جاري تحميل المتاجر...</p>
      </div>
    );
  }
  
  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-background to-muted/30 p-4">
      <Card className="w-full max-w-2xl shadow-2xl">
        <CardHeader className="text-center">
          <StoreIcon className="mx-auto h-12 w-12 text-primary mb-3" />
          <CardTitle className="text-3xl font-bold font-headline">
            إدارة المتاجر
          </CardTitle>
          {!user && <CardDescription>الرجاء تسجيل الدخول لعرض وإدارة متاجرك.</CardDescription>}
          {user && stores.length > 0 && <CardDescription>اختر متجرًا للعمل عليه، أنشئ متجرًا جديدًا، أو انضم لمتجر موجود.</CardDescription>}
          {user && stores.length === 0 && !loadingStores && <CardDescription>ليس لديك متاجر بعد. قم بإنشاء متجرك الأول أو انضم لمتجر موجود!</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-6">
          {user && (
            <>
              {stores.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-center text-foreground mb-2">متاجرك الحالية:</h3>
                  <div className="max-h-72 overflow-y-auto space-y-3 p-2 rounded-md border bg-muted/20">
                  {stores.map((store) => {
                    const isOwner = user.uid === store.ownerId;
                    const canManageSettings = isOwner || store.memberPermissions?.[user.uid]?.canManageStoreSettings;
                    const canManageMembers = isOwner || store.memberPermissions?.[user.uid]?.canManageMembers;
                    const canManageApiKeys = isOwner || store.memberPermissions?.[user.uid]?.canManageApiKeys;

                    return (
                    <Card key={store.id} className="bg-card shadow-sm">
                        <CardHeader className="p-4 pb-2">
                            <div className="flex justify-between items-start">
                                <Button
                                variant={activeStore?.id === store.id ? "default" : "outline"}
                                className="flex-grow justify-start py-3 text-base h-auto text-right"
                                onClick={() => handleSetStoreActive(store)}
                                disabled={activeStore?.id === store.id && pathname !== '/stores'}
                                >
                                <span className="flex items-center">
                                    <StoreIcon className="ms-2 h-5 w-5 opacity-80"/> {store.name}
                                </span>
                                {activeStore?.id === store.id && <CheckCircle className="h-5 w-5 text-green-400 me-auto" />}
                                </Button>
                                <div className="flex gap-1 me-auto">
                                    {canManageSettings && (
                                        <Button variant="ghost" size="icon" onClick={() => openEditModal(store)} title="تعديل تفاصيل المتجر">
                                            <Edit className="h-4 w-4 text-blue-600" />
                                        </Button>
                                    )}
                                     {canManageMembers && (
                                        <Button variant="ghost" size="icon" onClick={() => openManageMembersModal(store)} title="إدارة الأعضاء والصلاحيات">
                                            <Settings2 className="h-4 w-4 text-gray-600" />
                                        </Button>
                                    )}
                                    {canManageApiKeys && (
                                        <Button variant="ghost" size="icon" onClick={() => openApiKeysModal(store)} title="إدارة مفاتيح API">
                                            <KeyRound className="h-4 w-4 text-orange-500" />
                                        </Button>
                                    )}
                                    {isOwner ? (
                                        <Button variant="ghost" size="icon" onClick={() => openDeleteConfirm(store)} title="حذف المتجر">
                                            <Trash2 className="h-4 w-4 text-destructive" />
                                        </Button>
                                    ) : (
                                        <Button variant="ghost" size="icon" onClick={() => openLeaveConfirm(store)} title="مغادرة المتجر">
                                            <UserMinus className="h-4 w-4 text-destructive" />
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="p-4 pt-0 text-xs text-muted-foreground">
                            {isOwner && (
                                <Button
                                variant="destructive"
                                size="sm"
                                className="w-full mt-2"
                                onClick={() => handleMigration(store.id)}
                                disabled={isMigrating}
                                >
                                {isMigrating && migrationStoreId === store.id ? (
                                    <Loader2 className="ms-2 h-4 w-4 animate-spin" />
                                ) : (
                                    <DatabaseZap className="ms-2 h-4 w-4" />
                                )}
                                {isMigrating && migrationStoreId === store.id ? 'جاري الترحيل...' : `ترحيل البيانات القديمة إلى هذا المتجر`}
                                </Button>
                            )}
                        </CardContent>
                       {(isOwner || store.memberPermissions?.[user.uid]?.canSeeJoinCode) && store.joinCode && (
                            <CardFooter className="p-4 pt-0 text-xs text-muted-foreground">
                                <div className="flex items-center justify-between w-full">
                                    <span>رمز الانضمام: 
                                        <span className="font-mono text-foreground mr-1">
                                            {visibleJoinCodes[store.id] ? store.joinCode : '******'}
                                        </span>
                                    </span>
                                    <div className="flex gap-1">
                                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => toggleJoinCodeVisibility(store.id)} title={visibleJoinCodes[store.id] ? "إخفاء الرمز" : "إظهار الرمز"}>
                                            {visibleJoinCodes[store.id] ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                                        </Button>
                                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => copyToClipboard(store.joinCode!)} title="نسخ الرمز">
                                            <Copy className="h-3 w-3" />
                                        </Button>
                                    </div>
                                </div>
                            </CardFooter>
                       )}
                    </Card>
                  )})}
                  </div>
                </div>
              )}
              
              <Separator className="my-6" />

              <form onSubmit={handleCreateStore} className="space-y-4">
                 <h3 className="text-lg font-semibold text-center text-foreground mb-1">
                    إنشاء متجر جديد:
                </h3>
                <div className="space-y-2">
                  <Label htmlFor="newStoreName" className="text-sm">اسم المتجر <span className="text-red-500">*</span></Label>
                  <Input id="newStoreName" type="text" value={newStoreName} onChange={(e) => setNewStoreName(e.target.value)} placeholder="مثال: متجر الشاهين المركزي" required className="text-lg"/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="newStoreDesc" className="text-sm">وصف المتجر (سيستخدمه الذكاء الاصطناعي)</Label>
                  <Textarea id="newStoreDesc" value={newStoreDescription} onChange={(e) => setNewStoreDescription(e.target.value)} placeholder="مثال: متجر متخصص ببيع الأجهزة الإلكترونية والمنزلية في بغداد..."/>
                </div>
                 <div className="space-y-2">
                  <Label htmlFor="newStoreWelcome" className="text-sm">رسالة ترحيبية للمساعد الذكي</Label>
                  <Textarea id="newStoreWelcome" value={newStoreWelcomeMessage} onChange={(e) => setNewStoreWelcomeMessage(e.target.value)} placeholder="مثال: هلا بيك بمتجر الشاهين، شلون اكدر اخدمك اليوم؟"/>
                </div>
                <Button type="submit" className="w-full text-lg py-3" disabled={isCreatingStore || !newStoreName.trim()}>
                  {isCreatingStore ? <Loader2 className="ms-2 h-5 w-5 animate-spin" /> : <PlusCircle className="ms-2 h-5 w-5" />}
                  {isCreatingStore ? 'جاري إنشاء المتجر...' : 'إنشاء المتجر'}
                </Button>
              </form>

              <Separator className="my-6" />

              <form onSubmit={handleJoinStore} className="space-y-4">
                 <h3 className="text-lg font-semibold text-center text-foreground mb-1">
                    الانضمام لمتجر موجود:
                </h3>
                <div className="space-y-1">
                  <Label htmlFor="joinCodeInput" className="text-sm">رمز الانضمام للمتجر</Label>
                  <Input id="joinCodeInput" type="text" value={joinCodeInput} onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase().trim())} placeholder="أدخل رمز الانضمام" required className="text-lg" maxLength={8} />
                </div>
                <Button type="submit" className="w-full text-lg py-3" disabled={isJoiningStore || !joinCodeInput.trim()}>
                  {isJoiningStore ? <Loader2 className="ms-2 h-5 w-5 animate-spin" /> : <LogIn className="ms-2 h-5 w-5" />}
                  {isJoiningStore ? 'جاري الانضمام...' : 'الانضمام للمتجر'}
                </Button>
              </form>
            </>
          )}
        </CardContent>
        <CardFooter className="flex-col gap-3 text-center text-sm text-muted-foreground pt-6">
            <div className="flex justify-center items-center gap-4 w-full">
                <Button onClick={handleRefreshStores} variant="link" size="sm" disabled={loadingStores}>
                    {loadingStores ? <Loader2 className="ms-1 h-4 w-4 animate-spin"/> : null} تحديث قائمة المتاجر
                </Button>
                {user && (
                     <Button onClick={logoutUser} variant="outline" size="sm">
                        <UserLogOutIcon className="ms-1 h-4 w-4" /> تسجيل الخروج
                    </Button>
                )}
            </div>
            <p className="mt-2">
                سيتم ربط جميع البيانات بالمتجر الذي تختاره أو تنشئه أو تنضم إليه.
            </p>
        </CardFooter>
      </Card>
      
      {storeToEdit && (
        <EditStoreDetailsModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          store={storeToEdit}
          onSave={handleSaveStoreDetails}
        />
      )}

      {storeToManageApiKeys && (
        <ApiKeysManagerModal
          isOpen={isApiKeysModalOpen}
          onClose={() => setIsApiKeysModalOpen(false)}
          store={storeToManageApiKeys}
        />
      )}

      <ConfirmDeleteDialog
        isOpen={isDeleteConfirmOpen}
        onClose={() => setIsDeleteConfirmOpen(false)}
        onConfirm={confirmDelete}
        title={`حذف المتجر: ${storeToDelete?.name || ''}`}
        description="هل أنت متأكد أنك تريد حذف هذا المتجر؟ سيتم حذف جميع البيانات المرتبطة به (العناصر، المخزون، المبيعات، العملاء) ولا يمكن التراجع عن هذا الإجراء."
        confirmButtonText="نعم، قم بالحذف"
      />

      <ConfirmDeleteDialog
        isOpen={isLeaveConfirmOpen}
        onClose={() => setIsLeaveConfirmOpen(false)}
        onConfirm={confirmLeaveStore}
        title={`مغادرة المتجر: ${storeToLeave?.name || ''}`}
        description="هل أنت متأكد أنك تريد مغادرة هذا المتجر؟ لن تتمكن من الوصول إلى بياناته بعد المغادرة."
        confirmButtonText="نعم، أريد المغادرة"
      />

      {storeToManageMembers && user && (
        <ManageStoreMembersModal
          isOpen={isManageMembersModalOpen}
          onClose={() => {
            setIsManageMembersModalOpen(false);
            setStoreToManageMembers(null); 
          }}
          store={storeToManageMembers}
          currentUser={user}
          onRemoveMember={removeUserFromStore}
          onAssignRole={assignUserRole}
          fetchUsername={fetchUsernameByUid}
        />
      )}
    </div>
  );
}
