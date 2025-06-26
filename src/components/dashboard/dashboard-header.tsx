
'use client';
import React from 'react';
import { useRouter } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    PackageOpen, Warehouse, LineChart, LogOut, Store as StoreIcon, 
    Users, LayoutDashboard, Sparkles, Settings, UserCircle 
} from 'lucide-react';
import { 
    DropdownMenu, 
    DropdownMenuContent, 
    DropdownMenuItem, 
    DropdownMenuLabel, 
    DropdownMenuSeparator, 
    DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { useAuth } from '@/contexts/AuthContext';
import type { Store, TabKey, StoreMemberPermissions, UserRole } from '@/types'; 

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
  const { user, logoutUser, currentUserRole } = useAuth();
  const router = useRouter();

  const visibleTabs = TABS_CONFIG.filter(tab => currentUserPermissions && currentUserPermissions[tab.permissionFlag]);
  
  const roleDisplayMap: Record<UserRole, string> = {
      owner: 'مالك',
      admin: 'أدمن',
      assistant: 'مساعد',
      client: 'عميل',
  };
  const userDisplayName = user?.email?.split('@')[0] || 'مستخدم';
  const userRoleDisplay = currentUserRole ? roleDisplayMap[currentUserRole] : '';


  return (
    <header className="bg-card border-b p-3 rounded-t-xl shadow-sm mb-6 sticky top-0 z-40">
      {/* Top row for info and actions */}
      <div className="flex flex-wrap items-center justify-between gap-y-2 mb-2">
        <h1 className="text-xl font-bold font-headline">
          {activeStore ? `لوحة تحكم: ${activeStore.name}` : 'لوحة تحكم أعمالي'}
        </h1>
        <div className="flex items-center gap-2 sm:gap-4">
            <div className="flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-muted-foreground" />
                <div className="text-sm">
                    <span className="font-semibold">{userDisplayName}</span>
                    {userRoleDisplay && (
                        <Badge variant="outline" className="mr-2 text-xs">{userRoleDisplay}</Badge>
                    )}
                </div>
            </div>
            
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon" className="h-8 w-8">
                        <Settings className="h-4 w-4" />
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" dir="rtl">
                    <DropdownMenuLabel>الإعدادات والإجراءات</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {activeStore && (
                        <DropdownMenuItem onClick={() => router.push('/stores')}>
                            <StoreIcon className="ml-2 h-4 w-4" />
                            <span>إدارة/تبديل المتاجر</span>
                        </DropdownMenuItem>
                    )}
                    <DropdownMenuItem onClick={logoutUser} className="text-destructive focus:text-destructive">
                        <LogOut className="ml-2 h-4 w-4" />
                        <span>تسجيل الخروج</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>

        </div>
      </div>
      {/* Bottom row for tabs */}
      {visibleTabs.length > 0 && (
        <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
          <TabsList className="h-auto w-full justify-start rounded-lg bg-muted p-1 flex overflow-x-auto">
            {visibleTabs.map(tabConfig => (
                <TabsTrigger 
                  key={tabConfig.value} 
                  value={tabConfig.value} 
                  className="whitespace-nowrap px-3 py-1.5 text-xs sm:text-sm data-[state=active]:bg-background data-[state=active]:shadow-sm"
                >
                  <tabConfig.icon className="ml-2 h-4 w-4" /> {tabConfig.label}
                </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      )}
    </header>
  );
};

export default DashboardHeader;
