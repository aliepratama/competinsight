import React, { useEffect, useState } from 'react';
import { Outlet, useSearchParams, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '@/components/ThemeProvider';
import { 
  Gear, 
  Sun, 
  Moon, 
  CaretLeft,
  List,
  ChartLineUp, 
  ChatText,
  UploadSimple as Export,
  House,
  MagnifyingGlass,
  Flask,
  Storefront
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import WindowControls from '@/components/WindowControls';
import { Badge } from '@/components/ui/badge';

interface Product {
  id: string;
  name: string;
}

const ProjectLayout = () => {
  const { theme, setTheme } = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const initialProductId = searchParams.get('productId');
  const navigate = useNavigate();
  const location = useLocation();
  const [projectName, setProjectName] = useState('Loading...');
  
  // Global Product State
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>(initialProductId || '');

  useEffect(() => {
    if (projectId) {
      window.electronAPI.getProject(projectId).then(p => {
        if (p) setProjectName(p.name);
      });
      loadProducts(projectId);
    }
  }, [projectId]);

  // Sync selectedProductId to URL when it changes
  useEffect(() => {
    if (selectedProductId) {
      const newParams = new URLSearchParams(searchParams);
      newParams.set('productId', selectedProductId);
      setSearchParams(newParams);
    }
  }, [selectedProductId]);

  const loadProducts = async (id: string) => {
    try {
      const data = await window.electronAPI.listProducts(id);
      setProducts(data);
      if (data.length > 0 && !selectedProductId) {
        // Auto-select first product if none selected
        setSelectedProductId(data[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const sidebarItems = [
    { label: 'Overview', icon: House, path: '/dashboard' },
    { label: 'Reviews', icon: ChatText, path: '/reviews' },
    { label: 'Training Lab', icon: Flask, path: '/training' },
    { label: 'Analysis', icon: ChartLineUp, path: '/analysis' },
    { label: 'Export Data', icon: Export, path: '/export' },
  ];

  const showProductSelector = location.pathname !== '/dashboard';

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

             <div className="flex items-center gap-2 max-w-[200px] sm:max-w-[300px]">
                <div className="w-8 h-8 rounded-lg bg-primary/10 flex-shrink-0 flex items-center justify-center">
                    <Storefront weight="fill" className="text-primary w-5 h-5" />
                </div>
                {/* Replaced Search with Project Title */}
                <h1 className="font-heading font-semibold text-lg tracking-tight truncate" title={projectName}>
                    {projectName}
                </h1>
             </div>
          </div>

          {/* Right: Actions + Window Controls */}
          <div className="flex items-center h-full">
            <div className="flex items-center gap-3 no-drag-region mr-2">
              
              {showProductSelector && products.length > 0 && (
                 <div className="flex items-center gap-2 mr-4 max-w-[300px]">
                    <span className="text-sm text-muted-foreground hidden lg:inline whitespace-nowrap">One product selected:</span>
                    <Select value={selectedProductId} onValueChange={setSelectedProductId}>
                      <SelectTrigger className="w-[180px] h-9 bg-background/50 border-border">
                        <div className="truncate text-left block w-full pr-2">
                            <SelectValue placeholder="Select Product" />
                        </div>
                      </SelectTrigger>
                      <SelectContent>
                        {products.map(p => (
                          <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                 </div>
              )}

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
                            onClick={() => navigate(`${item.path}?projectId=${projectId}${selectedProductId ? `&productId=${selectedProductId}` : ''}`)}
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
            <Outlet context={{ selectedProductId, products }} />
         </main>
      </div>
    </div>
  );
};

export default ProjectLayout;
