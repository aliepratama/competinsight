import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, Settings, Layers, PieChart } from 'lucide-react';

const Sidebar = () => {
  return (
    <div className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col h-full text-slate-300">
      <div className="h-16 flex items-center px-6 border-b border-slate-800">
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-500 to-indigo-500 bg-clip-text text-transparent">
          CompetInsight
        </h1>
      </div>
      
      <nav className="flex-1 p-4 space-y-1">
        <NavLink 
          to="/" 
          className={({ isActive }) => 
            `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? 'bg-blue-600/10 text-blue-500' : 'hover:bg-slate-900'}`
          }
        >
          <Layers size={18} />
          <span>Projects</span>
        </NavLink>
        
        <NavLink 
          to="/dashboard" 
          className={({ isActive }) => 
            `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? 'bg-blue-600/10 text-blue-500' : 'hover:bg-slate-900'}`
          }
        >
          <LayoutDashboard size={18} />
          <span>Dashboard</span>
        </NavLink>

        <NavLink 
          to="/analysis" 
          className={({ isActive }) => 
            `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? 'bg-blue-600/10 text-blue-500' : 'hover:bg-slate-900'}`
          }
        >
          <PieChart size={18} />
          <span>Analysis</span>
        </NavLink>
        
        <NavLink 
          to="/settings" 
          className={({ isActive }) => 
            `flex items-center gap-3 px-3 py-2 rounded-md transition-colors ${isActive ? 'bg-blue-600/10 text-blue-500' : 'hover:bg-slate-900'}`
          }
        >
          <Settings size={18} />
          <span>Settings</span>
        </NavLink>
      </nav>

      <div className="p-4 border-t border-slate-800 text-xs text-slate-500">
        v1.0.0
      </div>
    </div>
  );
};

export default Sidebar;
