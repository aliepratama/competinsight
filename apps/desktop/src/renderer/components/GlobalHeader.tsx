import React from 'react';
import { useTheme } from '@/components/ThemeProvider';
import { SquaresFour, Sun, Moon, Gear, MagnifyingGlass } from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import WindowControls from '@/components/WindowControls';
import { useNavigate } from 'react-router-dom';

const GlobalHeader = () => {
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();

  return (
    <header className="sticky top-0 z-50 w-full border-b border-border bg-background/80 backdrop-blur supports-[backdrop-filter]:bg-background/60 draggable-region">
        <div className="flex items-center justify-between h-16 pl-4">
          {/* Sisi Kiri: Logo dan Brand Identity */}
          <div className="flex items-center gap-3 no-drag-region cursor-pointer" onClick={() => navigate('/')}>
             <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-900/20">
                <SquaresFour weight="fill" className="text-white w-5 h-5" />
             </div>
             <span className="font-heading font-bold text-xl tracking-tight">CompetInsight</span>
          </div>

          {/* Sisi Kanan: Aksi + Window Controls */}
          <div className="flex items-center h-full">
            <div className="flex items-center gap-3 no-drag-region mr-2">
              <div className="hidden md:flex relative group">
                  <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                  <input 
                    type="text" 
                    placeholder="Search projects..." 
                    className="bg-muted/50 border border-input rounded-full py-1.5 pl-9 pr-4 text-sm focus:outline-none focus:border-primary/50 focus:ring-1 focus:ring-primary/50 w-64 transition-all"
                  />
              </div>
              
              <div className="h-6 w-px bg-border mx-2 hidden md:block"></div>

              {/* <Badge variant="secondary" className="bg-primary/10 text-primary hover:bg-primary/20 border-primary/20 px-3 hidden sm:flex">
                PRO TEAM
              </Badge> */}

              <Button 
                variant="ghost" 
                size="icon" 
                className="text-muted-foreground hover:text-foreground"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>

              <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground" onClick={() => navigate('/settings')}>
                <Gear className="w-5 h-5" />
              </Button>

              <Avatar className="h-8 w-8 cursor-pointer border border-border hover:border-primary transition-colors">
                <AvatarImage src="https://github.com/shadcn.png" />
                <AvatarFallback>CN</AvatarFallback>
              </Avatar>
            </div>
            
            <div className="h-6 w-px bg-border mr-2"></div>
            <WindowControls />
          </div>
        </div>
      </header>
  );
};

export default GlobalHeader;
