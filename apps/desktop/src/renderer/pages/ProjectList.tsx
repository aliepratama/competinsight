import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Trash2, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface Project {
  id: string;
  name: string;
  category: string;
  updatedAt: string;
  _count?: { products: number };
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

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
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
    <div className="p-8 max-w-6xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Projects</h1>
          <p className="text-slate-400 mt-2">Manage your competitive analysis projects.</p>
        </div>
        <Button onClick={() => setIsCreating(!isCreating)}>
          <Plus className="mr-2 h-4 w-4" /> New Project
        </Button>
      </div>

      {isCreating && (
        <Card className="bg-slate-900 border-slate-800 animate-in fade-in slide-in-from-top-4">
          <CardHeader>
            <CardTitle className="text-lg">Create New Project</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="flex gap-4 items-end">
              <div className="grid w-full max-w-sm items-center gap-1.5">
                <Label htmlFor="name">Project Name</Label>
                <Input 
                  id="name" 
                  value={newProjectName} 
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Laptop Market Q1"
                  className="bg-slate-950 border-slate-700"
                  autoFocus
                />
              </div>
              <Button type="submit">Create</Button>
              <Button type="button" variant="ghost" onClick={() => setIsCreating(false)}>Cancel</Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {projects.map((project) => (
          <Card key={project.id} className="bg-slate-900 border-slate-800 hover:border-blue-500/50 transition-colors group">
            <CardHeader>
              <div className="flex justify-between items-start">
                <CardTitle className="text-xl group-hover:text-blue-400 transition-colors cursor-pointer" onClick={() => navigate(`/project/${project.id}`)}>
                  {project.name}
                </CardTitle>
                <Button variant="ghost" size="icon" className="text-slate-600 hover:text-red-400" onClick={() => handleDelete(project.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
              <CardDescription>
                Last updated: {new Date(project.updatedAt).toLocaleDateString()}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex justify-between items-center text-sm text-slate-400 mb-4">
                <span>Products: {project._count?.products || 0}</span>
                <span>Category: {project.category || 'N/A'}</span>
              </div>
              <Button className="w-full group-hover:bg-blue-600" onClick={() => navigate(`/dashboard?projectId=${project.id}`)}>
                View Dashboard <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}

        {projects.length === 0 && !isCreating && (
          <div className="col-span-full text-center py-20 border border-dashed border-slate-800 rounded-lg text-slate-500">
            <p>No projects found. Create your first one!</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default ProjectList;
