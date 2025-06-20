
'use client';
import React from 'react';
import Link from 'next/link';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { PackageOpen, Warehouse, LineChart, LogOut, Store as StoreIcon, Edit3, Users, LayoutDashboard } from 'lucide-react'; // Added LayoutDashboard
import { useAuth } from '@/contexts/AuthContext';
import type { Store, TabKey, StoreMemberPermissions } from '@/types'; 

interface DashboardHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  activeStore: Store | null; 
  currentUserPermissions: StoreMemberPermissions | null; 
}

const TABS_CONFIG: { value: TabKey; label: string; icon: React.ElementType, permissionKey: keyof StoreMemberPermissions }[] = [
  { value: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, permissionKey: 'canViewOverview' }, // Added
  { value: 'items', label: 'العناصر', icon: PackageOpen, permissionKey: 'canViewItems' },
  { value: 'inventory', label: 'المخزون', icon: Warehouse, permissionKey: 'canViewInventory' },
  { value: 'sales', label: 'المبيعات', icon: LineChart, permissionKey: 'canViewSales' },
  { value: 'customers', label: 'العملاء', icon: Users, permissionKey: 'canViewCustomers' },
];


const DashboardHeader: React.FC<DashboardHeaderProps> = ({ activeTab, onTabChange, activeStore, currentUserPermissions }) => {
  const { user, logoutUser } = useAuth();

  // Ensure currentUserPermissions is not null before filtering
  const visibleTabs = currentUserPermissions 
    ? TABS_CONFIG.filter(tab => currentUserPermissions[tab.permissionKey as keyof StoreMemberPermissions] ?? true)
    : TABS_CONFIG.filter(tab => defaultPermissions[tab.permissionKey as keyof StoreMemberPermissions] ?? true); // Fallback if permissions are null

  const defaultPermissions: StoreMemberPermissions = { // Define defaultPermissions locally if not available from context early
      canViewOverview: true,
      canViewItems: true,
      canViewInventory: true,
      canViewSales: true,
      canViewCustomers: true,
  };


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
      {visibleTabs.length > 0 && (
        <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
          <TabsList className={`grid w-full grid-cols-${visibleTabs.length > 0 ? visibleTabs.length : 1} bg-black bg-opacity-20 p-2 rounded-lg`}>
            {visibleTabs.map(tab => (
              <TabsTrigger 
                key={tab.value} 
                value={tab.value} 
                className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground"
              >
                <tab.icon className="ms-2 h-4 w-4" /> {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </header>
  );
};

export default DashboardHeader;
