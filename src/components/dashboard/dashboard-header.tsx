
'use client';
import React from 'react';
import { useSearchParams } from 'next/navigation';
import { useRouter } from 'next/navigation';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { 
    PackageOpen, Warehouse, LineChart, LogOut, Store as StoreIcon, 
    Users, LayoutDashboard, Sparkles, Settings, UserCircle, Bell, CheckCheck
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
import type { Store, TabKey, StoreMemberPermissions, UserRole, Notification } from '@/types'; 
import { ScrollArea } from '../ui/scroll-area';
import { cn } from '@/lib/utils';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';

interface DashboardHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  activeStore: Store | null; 
  currentUserPermissions: StoreMemberPermissions | null;
  notifications: Notification[];
  onMarkNotificationAsRead: (notificationId: string) => void;
  onMarkAllAsRead: () => void;
}

const TABS_CONFIG: { value: TabKey; label: string; icon: React.ElementType, permissionFlag: keyof StoreMemberPermissions }[] = [
  { value: 'overview', label: 'نظرة عامة', icon: LayoutDashboard, permissionFlag: 'canViewOverview' },
  { value: 'items', label: 'العناصر', icon: PackageOpen, permissionFlag: 'canViewItems' },
  { value: 'inventory', label: 'المخزون', icon: Warehouse, permissionFlag: 'canViewInventory' },
  { value: 'sales', label: 'المبيعات', icon: LineChart, permissionFlag: 'canViewSales' },
  { value: 'customers', label: 'العملاء', icon: Users, permissionFlag: 'canViewCustomersTab' },
  { value: 'ai-chat', label: 'المساعد الذكي', icon: Sparkles, permissionFlag: 'canUseAiChat' },
];


const DashboardHeader: React.FC<DashboardHeaderProps> = ({ 
    activeTab, onTabChange, activeStore, currentUserPermissions,
    notifications, onMarkNotificationAsRead, onMarkAllAsRead
}) => {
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

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const handleNotificationClick = (notification: Notification) => {
    onMarkNotificationAsRead(notification.id);
    router.push(notification.link);
  };


  return (
    <header className="bg-card/95 backdrop-blur-sm border-b sticky top-0 z-40 w-full">
      <div className="container mx-auto flex items-center justify-between gap-x-4 p-3 h-16">
        
        {/* Left Side: Store Name & User Info */}
        <div className="flex items-center gap-4">
          <div className="hidden sm:flex items-center gap-2">
            <StoreIcon className="h-5 w-5 text-primary"/>
            <h1 className="text-lg font-bold font-headline whitespace-nowrap">
              {activeStore ? activeStore.name : 'لوحة التحكم'}
            </h1>
          </div>
          <div className="flex items-center gap-2">
                <UserCircle className="h-5 w-5 text-muted-foreground" />
                <div className="text-sm whitespace-nowrap">
                    <span className="font-semibold">{userDisplayName}</span>
                    {userRoleDisplay && (
                        <Badge variant="outline" className="mr-2 text-xs">{userRoleDisplay}</Badge>
                    )}
                </div>
            </div>
        </div>

        {/* Center: Tabs */}
        {visibleTabs.length > 0 && (
          <div className="flex-1 flex justify-center min-w-0">
            <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
              <TabsList className="h-9">
                {visibleTabs.map(tabConfig => (
                    <TabsTrigger 
                      key={tabConfig.value} 
                      value={tabConfig.value} 
                      className="text-xs sm:text-sm"
                    >
                      <tabConfig.icon className="ml-1.5 h-4 w-4" /> 
                      <span className="hidden sm:inline">{tabConfig.label}</span>
                    </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
        )}

        {/* Right Side: Actions */}
        <div className="flex items-center gap-1 sm:gap-2">
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="ghost" size="icon" className="relative h-8 w-8">
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-xs text-white">
                    {unreadCount}
                  </span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent align="end" className="w-80 p-0">
                <div className="p-3 border-b flex justify-between items-center">
                  <h3 className="font-semibold">الإشعارات</h3>
                  {unreadCount > 0 && (
                    <Button variant="link" size="sm" className="p-0 h-auto" onClick={onMarkAllAsRead}>
                      <CheckCheck className="h-4 w-4 ml-1"/>
                      تمييز الكل كمقروء
                    </Button>
                  )}
                </div>
                <ScrollArea className="h-[300px]">
                  {notifications.length > 0 ? (
                    notifications.map(notif => (
                      <div 
                        key={notif.id}
                        onClick={() => handleNotificationClick(notif)}
                        className={cn(
                          "p-3 border-b last:border-b-0 hover:bg-muted/50 cursor-pointer",
                          !notif.isRead && "bg-primary/10"
                        )}
                      >
                        <p className="font-semibold text-sm">{notif.title}</p>
                        <p className="text-xs text-muted-foreground">{notif.message}</p>
                        <p className="text-xs text-muted-foreground/80 mt-1">{new Date(notif.createdAt).toLocaleString('ar-EG')}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-center text-muted-foreground py-10">لا توجد إشعارات بعد.</p>
                  )}
                </ScrollArea>
            </PopoverContent>
          </Popover>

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
    </header>
  );
};

export default DashboardHeader;
