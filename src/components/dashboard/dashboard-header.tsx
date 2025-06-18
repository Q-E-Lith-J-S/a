
'use client';
import React from 'react';
import Link from 'next/link';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PackageOpen, Warehouse, LineChart, LogOut, Store as StoreIcon, Edit3, Users } from 'lucide-react'; // Added Users
import { useAuth } from '@/contexts/AuthContext';
import type { Store } from '@/types';

interface DashboardHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  activeStore: Store | null; // Pass the active store
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({ activeTab, onTabChange, activeStore }) => {
  const { user, logoutUser } = useAuth();

  return (
    <header className="bg-gradient-to-r from-primary to-purple-800 text-primary-foreground p-5 rounded-xl shadow-lg mb-8">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
        <h1 className="text-3xl font-bold font-headline">
          {activeStore ? `لوحة تحكم: ${activeStore.name}` : 'لوحة تحكم أعمالي'}
        </h1>
        <div className="flex items-center gap-3 mt-3 sm:mt-0">
          {user && (
            <span className="text-sm hidden md:inline">{user.email?.split('@')[0]}</span>
          )}
          {activeStore && (
             <Link href="/stores" passHref>
                <Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-white/20">
                    <Edit3 className="ms-1 h-4 w-4" />
                    تغيير/إدارة المتاجر
                </Button>
             </Link>
          )}
          <Button 
            variant="ghost" 
            size="sm" 
            onClick={logoutUser} 
            className="text-primary-foreground hover:bg-white/20"
          >
            <LogOut className="ms-1 h-4 w-4" />
            تسجيل الخروج
          </Button>
        </div>
      </div>
      <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
        <TabsList className="grid w-full grid-cols-4 bg-black bg-opacity-20 p-2 rounded-lg"> {/* Changed grid-cols-3 to grid-cols-4 */}
          <TabsTrigger value="items" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <PackageOpen className="ms-2 h-4 w-4" /> العناصر
          </TabsTrigger>
          <TabsTrigger value="inventory" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <Warehouse className="ms-2 h-4 w-4" /> المخزون
          </TabsTrigger>
          <TabsTrigger value="sales" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <LineChart className="ms-2 h-4 w-4" /> المبيعات
          </TabsTrigger>
          <TabsTrigger value="customers" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"> {/* New Tab */}
            <Users className="ms-2 h-4 w-4" /> العملاء
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </header>
  );
};

export default DashboardHeader;
