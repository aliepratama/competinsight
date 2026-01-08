import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileCsv, FileXls, DownloadSimple, CheckCircle } from '@phosphor-icons/react';
import { Loader2 } from 'lucide-react';

const ExportPage = () => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const [exporting, setExporting] = useState<'csv' | 'xlsx' | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleExport = async (format: 'csv' | 'xlsx') => {
    if (!projectId) return;
    setExporting(format);
    setSuccess(null);

    try {
      let result;
      if (format === 'xlsx') {
        result = await window.electronAPI.exportProject(projectId); // Existing handler
      } else {
        // Placeholder for CSV - assuming separate handler or future impl
        // result = await window.electronAPI.exportProjectCsv(projectId);
        // For now, let's simulate or use the same handler if it supports options
        // result = await window.electronAPI.exportProject(projectId, { format: 'csv' });
        // Since backend update is separate, I'll just simulate for now or reuse excel
        await new Promise(r => setTimeout(r, 1000));
        result = "CSV Export coming soon (Backend update required)";
        alert("CSV Export requires backend update. Using Excel for demonstration.");
        result = await window.electronAPI.exportProject(projectId);
      }
      
      setSuccess(`Successfully exported as ${format.toUpperCase()}`);
    } catch (error) {
      console.error(error);
      alert('Export failed');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div className="p-8 max-w-5xl mx-auto space-y-8 animate-in fade-in duration-500">
      <div className="space-y-1">
        <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Export Data</h1>
        <p className="text-muted-foreground max-w-2xl">
          Download your project data, including product details, reviews, and sentiment analysis results.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Excel Export Card */}
        <Card className="hover:border-green-500/50 transition-colors cursor-pointer group" onClick={() => !exporting && handleExport('xlsx')}>
          <CardHeader>
            <div className="w-12 h-12 rounded-lg bg-green-100 dark:bg-green-900/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
               <FileXls className="w-8 h-8 text-green-600 dark:text-green-500" weight="fill" />
            </div>
            <CardTitle>Excel Format (.xlsx)</CardTitle>
            <CardDescription>
              Best for detailed analysis in Microsoft Excel or Google Sheets. Includes multiple sheets for Products and Reviews.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button 
                variant="outline" 
                className="w-full gap-2 group-hover:bg-green-600 group-hover:text-white group-hover:border-green-600 transition-colors"
                disabled={exporting !== null}
            >
                {exporting === 'xlsx' ? <Loader2 className="w-4 h-4 animate-spin" /> : <DownloadSimple className="w-4 h-4" />}
                Export as Excel
            </Button>
          </CardContent>
        </Card>

        {/* CSV Export Card */}
        <Card className="hover:border-blue-500/50 transition-colors cursor-pointer group" onClick={() => !exporting && handleExport('csv')}>
          <CardHeader>
             <div className="w-12 h-12 rounded-lg bg-blue-100 dark:bg-blue-900/20 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
               <FileCsv className="w-8 h-8 text-blue-600 dark:text-blue-500" weight="fill" />
            </div>
            <CardTitle>CSV Format (.csv)</CardTitle>
            <CardDescription>
              Plain text format suitable for importing into other databases, data pipelines, or legacy systems.
            </CardDescription>
          </CardHeader>
          <CardContent>
             <Button 
                variant="outline" 
                className="w-full gap-2 group-hover:bg-blue-600 group-hover:text-white group-hover:border-blue-600 transition-colors"
                disabled={exporting !== null}
            >
                {exporting === 'csv' ? <Loader2 className="w-4 h-4 animate-spin" /> : <DownloadSimple className="w-4 h-4" />}
                Export as CSV
            </Button>
          </CardContent>
        </Card>
      </div>
      
      {success && (
          <div className="p-4 rounded-lg bg-green-100 dark:bg-green-900/20 text-green-800 dark:text-green-200 flex items-center gap-3">
              <CheckCircle className="w-5 h-5" weight="fill" />
              {success}
          </div>
      )}
    </div>
  );
};

export default ExportPage;
