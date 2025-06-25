
'use client';
import React from 'react';
import Link from 'next/link';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PackageOpen, Warehouse, LineChart, LogOut, Store as StoreIcon, Users, LayoutDashboard, Sparkles } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import type { Store, TabKey, StoreMemberPermissions } from '@/types'; 

interface DashboardHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  activeStore: Store | null; 
  currentUserPermissions: StoreMemberPermissions | null;
}

const TABS_CONFIG: { value: TabKey; label: string; icon: React.ElementType, permissionFlag: keyof StoreMemberPermissions }[] = [
  { value: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, permissionFlag: 'canViewOverview' },
  { value: 'items', label: 'العناصر', icon: PackageOpen, permissionFlag: 'canViewItems' },
  { value: 'inventory', label: 'المخزون', icon: Warehouse, permissionFlag: 'canViewInventory' },
  { value: 'sales', label: 'المبيعات', icon: LineChart, permissionFlag: 'canViewSales' },
  { value: 'customers', label: 'العملاء', icon: Users, permissionFlag: 'canViewCustomersTab' },
  { value: 'ai-chat', label: 'المساعد الذكي', icon: Sparkles, permissionFlag: 'canUseAiChat' },
];


const DashboardHeader: React.FC<DashboardHeaderProps> = ({ activeTab, onTabChange, activeStore, currentUserPermissions }) => {
  const { user, logoutUser } = useAuth();

  const visibleTabs = TABS_CONFIG.filter(tab => currentUserPermissions && currentUserPermissions[tab.permissionFlag]);

  return (
    <header className="bg-gradient-to-r from-primary to-purple-800 text-primary-foreground p-4 sm:p-5 rounded-xl shadow-lg mb-8">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
        <h1 className="text-3xl font-bold font-headline">
          {activeStore ? `لوحة تحكم: ${activeStore.name}` : 'لوحة تحكم أعمالي'}
        </h1>
        <div className="flex items-center gap-2 sm:gap-3 mt-3 sm:mt-0">
          {user && (
            <span className="text-sm hidden md:inline">{user.email?.split('@')[0]}</span>
          )}
          {activeStore && (
             <Link href="/stores" passHref>
                <Button variant="ghost" size="sm" className="text-primary-foreground hover:bg-white/20">
                    <StoreIcon className="ms-1 h-4 w-4" />
                    إدارة/تبديل المتاجر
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
      {visibleTabs.length > 0 && (
        <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
          <TabsList className="h-auto w-full justify-start rounded-lg bg-black bg-opacity-20 p-1 flex overflow-x-auto">
            {visibleTabs.map(tabConfig => (
                <TabsTrigger 
                  key={tabConfig.value} 
                  value={tabConfig.value} 
                  className="whitespace-nowrap px-3 py-1.5 sm:px-4 sm:py-2 data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"
                >
                  <tabConfig.icon className="ms-2 h-4 w-4" /> {tabConfig.label}
                </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </header>
  );
};

export default DashboardHeader;
