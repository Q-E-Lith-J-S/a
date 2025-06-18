
import { useContext } from 'react';
// Ensure AuthContext.tsx path is correct if it's different
// For this example, assuming AuthContext.tsx is in /src/contexts/
// Adjust the import path if your AuthContext.tsx is located elsewhere.
import { AuthContext } from '@/contexts/AuthContext'; 

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
