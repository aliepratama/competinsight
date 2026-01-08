import React, { useEffect, useState } from 'react';
import { Outlet, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '@/components/ThemeProvider';
import { 
  SquaresFour, 
  Gear, 
  Sun, 
  Moon, 
  CaretLeft,
  List,
  ChartLineUp, 
  ChatText,
  UploadSimple as Export,
  House,
  MagnifyingGlass
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import WindowControls from '@/components/WindowControls';
import { Badge } from '@/components/ui/badge';

const ProjectLayout = () => {
  const { theme, setTheme } = useTheme();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const navigate = useNavigate();
  const location = useLocation();
  const [projectName, setProjectName] = useState('Loading...');

  useEffect(() => {
    if (projectId) {
      window.electronAPI.getProject(projectId).then(p => {
        if (p) setProjectName(p.name);
      });
    }
  }, [projectId]);

  const sidebarItems = [
    { label: 'Overview', icon: House, path: '/dashboard' },
    { label: 'Analysis', icon: ChartLineUp, path: '/analysis' },
    { label: 'Reviews', icon: ChatText, path: '/reviews' },
    { label: 'Export Data', icon: Export, path: '/export' },
  ];

  return (
    <div className="flex flex-col h-screen bg-background text-foreground transition-colors duration-300">
      {/* Custom Header for Project View - Replaces Search with Title */}
      <header className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 draggable-region">
        <div className="flex items-center justify-between h-16 pl-4">
          
          {/* Left: Brand / Back */}
          <div className="flex items-center gap-4 no-drag-region">
             <Button variant="ghost" size="sm" className="gap-2 text-muted-foreground hover:text-foreground" onClick={() => navigate('/')}>
                <CaretLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back to Projects</span>
             </Button>
             
             <div className="h-6 w-px bg-border hidden sm:block"></div>

             <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center">
                    <SquaresFour weight="fill" className="text-primary w-5 h-5" />
                </div>
                {/* Replaced Search with Project Title */}
                <h1 className="font-heading font-semibold text-lg tracking-tight">{projectName}</h1>
                <Badge variant="outline" className="ml-2 bg-muted/50 text-muted-foreground font-normal">
                    Free Plan
                </Badge>
             </div>
          </div>

          {/* Right: Actions + Window Controls */}
          <div className="flex items-center h-full">
            <div className="flex items-center gap-3 no-drag-region mr-2">
              <Button 
                variant="ghost" 
                size="icon" 
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>
              
              <div className="h-6 w-px bg-border"></div>
              
               <Button 
                  variant="ghost" 
                  size="icon"
                  className="text-muted-foreground hover:text-foreground"
                  onClick={() => navigate(`/settings?projectId=${projectId}`)}
               >
                  <Gear className="w-5 h-5" />
               </Button>

            </div>
            
            <div className="h-6 w-px bg-border mr-2"></div>
            <WindowControls />
          </div>
        </div>
      </header>

      {/* Main Layout Body */}
      <div className="flex flex-1 overflow-hidden">
         {/* Sidebar Navigation */}
         <aside className="w-64 border-r border-border bg-card/50 hidden md:flex flex-col">
            <div className="p-4 space-y-1">
                {sidebarItems.map((item) => {
                    const isActive = location.pathname === item.path;
                    return (
                        <Button 
                            key={item.label}
                            variant={isActive ? "secondary" : "ghost"}
                            className={`w-full justify-start gap-3 ${isActive ? 'bg-secondary text-secondary-foreground font-medium' : 'text-muted-foreground'}`}
                            onClick={() => navigate(`${item.path}?projectId=${projectId}`)}
                        >
                            <item.icon className="w-4 h-4" />
                            {item.label}
                        </Button>
                    );
                })}
            </div>
            {/* Bottom sidebar items */}
            <div className="mt-auto p-4 border-t border-border">
                <Button 
                    variant="ghost" 
                    className={`w-full justify-start gap-3 ${location.pathname === '/settings' ? 'bg-secondary text-secondary-foreground font-medium' : 'text-muted-foreground'}`}
                    onClick={() => navigate(`/settings?projectId=${projectId}`)}
                >
                    <Gear className="w-4 h-4" /> Settings
                </Button>
            </div>
         </aside>

         {/* Content Area */}
         <main className="flex-1 overflow-auto bg-background">
            <Outlet />
         </main>
      </div>
    </div>
  );
};

export default ProjectLayout;
