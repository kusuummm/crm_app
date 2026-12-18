import React, { createContext, useContext, useState } from 'react';
import { useWindowDimensions } from 'react-native';

interface SidebarContextValue {
  isDesktop: boolean;
  mobileOpen: boolean;
  collapsed: boolean;
  openMobile: () => void;
  closeMobile: () => void;
  toggleSidebar: () => void;
}

const SidebarContext = createContext<SidebarContextValue>({
  isDesktop: false,
  mobileOpen: false,
  collapsed: false,
  openMobile: () => {},
  closeMobile: () => {},
  toggleSidebar: () => {},
});

export function SidebarProvider({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 768;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const toggleSidebar = () => {
    if (isDesktop) {
      setCollapsed((v) => !v);
    } else {
      setMobileOpen((v) => !v);
    }
  };

  return (
    <SidebarContext.Provider
      value={{
        isDesktop,
        mobileOpen,
        collapsed,
        openMobile: () => setMobileOpen(true),
        closeMobile: () => setMobileOpen(false),
        toggleSidebar,
      }}
    >
      {children}
    </SidebarContext.Provider>
  );
}

export const useSidebar = () => useContext(SidebarContext);
