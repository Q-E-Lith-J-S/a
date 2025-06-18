
'use client';
import React from 'react';
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button"; // Added
import { PackageOpen, Warehouse, LineChart, LogOut } from 'lucide-react'; // Added LogOut
import { useAuth } from '@/contexts/AuthContext'; // Added

interface DashboardHeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

const DashboardHeader: React.FC<DashboardHeaderProps> = ({ activeTab, onTabChange }) => {
  const { user, logoutUser } = useAuth(); // Added

  return (
    <header className="bg-gradient-to-r from-primary to-purple-800 text-primary-foreground p-5 rounded-xl shadow-lg mb-8">
      <div className="flex flex-col sm:flex-row justify-between items-center mb-4">
        <h1 className="text-3xl font-bold font-headline">لوحة تحكم أعمالي</h1>
        {user && ( // Added
          <div className="flex items-center gap-3 mt-3 sm:mt-0">
            <span className="text-sm hidden md:inline">{user.email}</span>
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
        )}
      </div>
      <Tabs value={activeTab} onValueChange={onTabChange} dir="rtl">
        <TabsList className="grid w-full grid-cols-3 bg-black bg-opacity-20 p-2 rounded-lg">
          <TabsTrigger value="items" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <PackageOpen className="ms-2 h-4 w-4" /> العناصر
          </TabsTrigger>
          <TabsTrigger value="inventory" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <Warehouse className="ms-2 h-4 w-4" /> المخزون
          </TabsTrigger>
          <TabsTrigger value="sales" className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground">
            <LineChart className="ms-2 h-4 w-4" /> المبيعات
          </TabsTrigger>
        </TabsList>
      </Tabs>
    </header>
  );
};

export default DashboardHeader;
