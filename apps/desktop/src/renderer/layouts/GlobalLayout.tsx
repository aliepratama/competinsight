import React from 'react';
import { Outlet } from 'react-router-dom';
import GlobalHeader from '../components/GlobalHeader';

const GlobalLayout = () => {
  return (
    <div className="flex flex-col min-h-screen bg-background text-foreground transition-colors duration-300">
      <GlobalHeader />
      <main className="flex-1 w-full">
         <Outlet />
      </main>
    </div>
  );
};

export default GlobalLayout;
