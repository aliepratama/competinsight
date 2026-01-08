import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  Plus, 
  DotsThreeVertical, 
  SquaresFour, 
  Globe,
  Trash
} from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from "@/components/ui/dialog";
import GlobalHeader from '../components/GlobalHeader';

interface Project {
  id: string;
  name: string;
  category: string;
  updatedAt: string;
  _count?: { products: number };
  products?: { imageUrl?: string }[];
}

const ProjectList = () => {
  const [projects, setProjects] = useState<Project[]>([]);
  const [newProjectName, setNewProjectName] = useState('');
  const [isCreating, setIsCreating] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      const data = await window.electronAPI.listProjects();
      setProjects(data);
    } catch (error) {
      console.error('Failed to load projects', error);
    }
  };

  const handleCreate = async () => {
    if (!newProjectName.trim()) return;

    try {
      await window.electronAPI.createProject(newProjectName, 'General');
      setNewProjectName('');
      setIsCreating(false);
      loadProjects();
    } catch (error) {
      console.error('Failed to create project', error);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this project and all its data?')) {
      await window.electronAPI.deleteProject(id);
      loadProjects();
    }
  };

  return (
    <div className="min-h-screen bg-background font-sans text-foreground flex flex-col transition-colors duration-300">
      {/* 1. Global Header */}
      <GlobalHeader />

      {/* 2. Main Container */}
      <main className="flex-1 container mx-auto px-4 py-8 animate-in fade-in duration-500">
        
        {/* Hierarchy: Section Heading */}
        <div className="flex items-center justify-between mb-8">
            <h2 className="font-heading text-2xl font-semibold">Recent notebooks</h2>
            <div className="flex gap-2">
                {/* Filter/Sort controls could go here */}
            </div>
        </div>

        {/* 3. Grid System */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            
            {/* Create New Project Card */}
            <Dialog open={isCreating} onOpenChange={setIsCreating}>
              <DialogTrigger asChild>
                <div role="button" className="group relative flex flex-col items-center justify-center h-full min-h-[280px] rounded-xl border-2 border-dashed border-border bg-card/50 hover:border-primary/50 hover:bg-card transition-all duration-300 cursor-pointer overflow-hidden">
                    <div className="w-14 h-14 rounded-full bg-muted group-hover:bg-primary/20 flex items-center justify-center mb-4 transition-colors">
                        <Plus weight="bold" className="w-6 h-6 text-muted-foreground group-hover:text-primary transition-colors" />
                    </div>
                    <span className="font-medium text-muted-foreground group-hover:text-foreground">New Project</span>
                </div>
              </DialogTrigger>
              <DialogContent className="sm:max-w-md">
                <DialogHeader>
                  <DialogTitle className="font-heading">Create New Project</DialogTitle>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                  <div className="grid gap-2">
                    <Label htmlFor="name">Project Name</Label>
                    <Input
                      id="name"
                      value={newProjectName}
                      onChange={(e) => setNewProjectName(e.target.value)}
                      placeholder="e.g., Q3 Market Analysis"
                      className="focus:border-primary"
                      autoFocus
                    />
                  </div>
                </div>
                <DialogFooter>
                  <Button variant="ghost" onClick={() => setIsCreating(false)}>Cancel</Button>
                  <Button onClick={handleCreate} disabled={!newProjectName.trim()}>Create Project</Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>

            {/* Project Cards */}
            {projects.map((project) => {
                // Determine cover image
                const coverImage = project.products?.[0]?.imageUrl;

                return (
                  <div 
                    key={project.id} 
                    className="group relative flex flex-col bg-card border border-border rounded-xl overflow-hidden hover:shadow-xl hover:shadow-black/5 dark:hover:shadow-black/40 hover:border-border transition-all duration-300 cursor-pointer"
                    onClick={() => navigate(`/dashboard?projectId=${project.id}`)}
                  >
                        {/* Upper Right Menu - Positioned absolute */}
                        <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button variant="secondary" size="icon" className="h-8 w-8 rounded-full bg-black/50 hover:bg-black/70 text-white backdrop-blur-sm border-0">
                                        <DotsThreeVertical weight="bold" />
                                    </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-48">
                                    <DropdownMenuItem className="cursor-pointer text-destructive focus:text-destructive" onClick={() => handleDelete(project.id)}>
                                        <Trash className="mr-2 h-4 w-4" /> Delete
                                    </DropdownMenuItem>
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </div>

                        {/* Top/Center Visual */}
                        <div className="h-40 w-full bg-muted relative overflow-hidden">
                            {coverImage ? (
                                <img 
                                    src={coverImage} 
                                    alt={project.name} 
                                    className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500" 
                                />
                            ) : (
                                <div className="w-full h-full bg-gradient-to-br from-muted to-muted/50 flex items-center justify-center transition-all">
                                    <SquaresFour weight="duotone" className="w-16 h-16 text-muted-foreground/30 group-hover:text-primary/30 transition-colors" />
                                </div>
                            )}
                            
                            {/* Overlay gradient */}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent opacity-60"></div>
                        </div>

                        {/* Bottom Section */}
                        <div className="p-5 flex flex-col flex-1">
                            <h3 className="font-heading text-lg font-semibold text-card-foreground line-clamp-1 mb-1 group-hover:text-primary transition-colors">
                                {project.name}
                            </h3>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                                <span>{new Date(project.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                                <span className="w-1 h-1 rounded-full bg-muted-foreground/50"></span>
                                <span>{project._count?.products || 0} items</span>
                            </div>

                            <div className="mt-auto pt-4 border-t border-border flex items-center justify-between">
                                <div className="flex gap-2 text-muted-foreground">
                                    {project.products?.[0]?.imageUrl && (
                                         <Globe className="w-4 h-4 hover:text-primary transition-colors" />
                                    )}
                                </div>
                                <span className="text-xs font-medium text-muted-foreground group-hover:text-foreground transition-colors uppercase tracking-wider">
                                    {project.category || 'Competitor Analysis'}
                                </span>
                            </div>
                        </div>
                  </div>
                );
            })}
        </div>
      </main>
    </div>
  );
};

export default ProjectList;
