import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { 
  MagnifyingGlass, 
  Funnel, 
  Plus, 
  PencilSimple, 
  Check, 
  X,
  CaretDown,
  Info,
  Robot,
  Lightning,
  Tag,
  Trash
} from '@phosphor-icons/react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Label } from '@/components/ui/label';
import { useTheme } from '@/components/ThemeProvider';
import { Loader2 } from 'lucide-react';
import { AutoLabelModal } from '../components/ReviewAnalysis/AutoLabelModal';

interface Review {
  id: string;
  reviewer: string;
  date: string;
  comment: string;
  sentiment: string | null;
  confidence: number | null;
  rating: number;
  isManual: boolean;
}

interface Product {
  id: string;
  name: string;
}

const ReviewsPage = () => {
  const { theme } = useTheme();
  const [searchParams] = useSearchParams(); // ?projectId=...
  const projectId = searchParams.get('projectId');
  const productId = searchParams.get('productId');
  
  // Products now managed by Layout
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sentimentFilter, setSentimentFilter] = useState<string>('All');
  const [analyzing, setAnalyzing] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  
  // Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSentiment, setEditSentiment] = useState<string>('Netral');

  const handleUpdateSentiment = async (id: string) => {
    try {
      await window.electronAPI.updateReviewSentiment(id, editSentiment, true);
      setReviews(prev => prev.map(r => r.id === id ? { ...r, sentiment: editSentiment, isManual: true } : r));
      setEditingId(null);
    } catch (e) {
      console.error('Failed to update', e);
    }
  };

  useEffect(() => {
    if (productId) {
      loadReviews(productId);
    }
  }, [productId]);

  const loadReviews = async (prodId: string) => {
    setLoading(true);
    try {
      const data = await window.electronAPI.listReviews(prodId);
      setReviews(data);
    } finally {
      setLoading(false);
    }
  };

  const filteredReviews = useMemo(() => {
    return reviews.filter(r => {
      const matchesSearch = r.reviewer.toLowerCase().includes(searchQuery.toLowerCase()) || 
                            r.comment.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesFilter = sentimentFilter === 'All' 
                            ? true 
                            : sentimentFilter === 'Unlabelled' 
                                ? !r.sentiment 
                                : r.sentiment === sentimentFilter;

      return matchesSearch && matchesFilter;
    });
  }, [reviews, searchQuery, sentimentFilter]);


  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(filteredReviews.map(r => r.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleSelectOne = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedIds(prev => [...prev, id]);
    } else {
      setSelectedIds(prev => prev.filter(i => i !== id));
    }
  };

  const handleBulkAction = async (action: 'label' | 'clean' | 'delete', value?: string) => {
      if (!confirm(`Apply ${action} to ${selectedIds.length} items? This cannot be undone.`)) return;
      
      setAnalyzing(true);
      try {
          if (action === 'delete') {
              await window.electronAPI.bulkDeleteReviews(selectedIds);
              setReviews(prev => prev.filter(r => !selectedIds.includes(r.id)));
          } else if (action === 'label' && value) {
              await window.electronAPI.bulkUpdateSentiment(selectedIds, value);
              setReviews(prev => prev.map(r => selectedIds.includes(r.id) ? { ...r, sentiment: value, isManual: true } : r));
          }
           else if (action === 'clean') {
               // Only clean unlabelled from selection? User didn't specify for BULK manual action, 
               // usually manual selection overrides. But let's stick to "Auto Clean is special for unlabelled"
               // If handling manual selection, we might process all. 
               // However, user said "untuk auto label dan auto clean nya itu harusnya khusus untuk yang unlabelled aja"
               // "Auto Clean" usually implies the big button. 
               // For this manual bulk action, I'll process selected.
               await window.electronAPI.invoke('analyze:autoClean', selectedIds);
               await loadReviews(productId!); // Reload to show changes
               alert('Cleaned selected reviews!');
          }
          setSelectedIds([]);
      } catch(e) {
          console.error(e);
          alert('Action failed');
      } finally {
        setAnalyzing(false);
      }
  };
  
  const handleAutoCleanAll = async () => {
    if (!productId) return;
    
    // User requested Auto Clean to apply to ALL reviews (reverted from "unlabelled only")
    if (!confirm(`Auto Clean will process ALL ${reviews.length} reviews using your Pipeline settings. Original text will be overwritten. Continue?`)) return;
    
    setAnalyzing(true);
    try {
       const allIds = reviews.map(r => r.id);
       await window.electronAPI.invoke('analyze:autoClean', allIds);
       await loadReviews(productId);
       alert(`Cleaned ${allIds.length} reviews!`);
    } catch (e) {
      alert('Auto-clean failed: ' + e);
    } finally {
      setAnalyzing(false);
    }
  };

  // ... existing code ...

  const [showAutoLabelModal, setShowAutoLabelModal] = useState(false);

  const handleAutoLabel = async () => {
    if (!productId) return;
    // Count unlabelled for confirmation
    const unlabelledCount = reviews.filter(r => !r.sentiment).length;
    if (unlabelledCount === 0) {
        alert("All reviews are already labelled.");
        return;
    }
    setShowAutoLabelModal(true);
  };
  
  const handleApplyAutoLabels = async (changes: { id: string, sentiment: string }[]) => {
      // Apply bulk update via IPC
      // Using existing bulk update endpoint or new one? 
      // Existing review:bulkUpdate takes { ids, sentiment } (single sentiment for all)
      // We need mixed update. Loop or new endpoint?
      // Loop is fine for <1000 items, or we group by sentiment.
      
      const groups: Record<string, string[]> = {};
      changes.forEach(c => {
          if (!groups[c.sentiment]) groups[c.sentiment] = [];
          groups[c.sentiment].push(c.id);
      });

      setAnalyzing(true);
      try {
          for (const [sentiment, ids] of Object.entries(groups)) {
              if (ids.length > 0) {
                  await window.electronAPI.bulkUpdateSentiment(ids, sentiment);
              }
          }
          await loadReviews(productId!);
          alert(`Successfully auto-labelled ${changes.length} reviews!`);
      } catch (e) {
          console.error(e);
          alert("Failed to apply labels: " + e);
      } finally {
          setAnalyzing(false);
          setShowAutoLabelModal(false);
      }
  };

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 min-h-screen pb-20 animate-in fade-in duration-300">
      
      {/* ... existing header ... */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reviews</h1>
          <p className="text-muted-foreground mt-1">Manage and analyze customer feedback</p>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="border border-border rounded-lg bg-card shadow-sm overflow-hidden">
         
         <div className="p-4 border-b border-border flex gap-4 items-center bg-muted/20">
             <div className="relative flex-1 max-w-sm">
                 <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                 <Input 
                    placeholder="Search reviews..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9 bg-background"
                 />
             </div>
             
             {/* Sentiment Filter Dropdown */}
             <div className="w-[180px]">
                <Select value={sentimentFilter} onValueChange={setSentimentFilter}>
                    <SelectTrigger className="bg-background">
                        <div className="flex items-center gap-2">
                            <Funnel className="w-4 h-4 text-muted-foreground" />
                            <SelectValue placeholder="All Sentiments" />
                        </div>
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="All">All Sentiments</SelectItem>
                        <SelectItem value="Unlabelled">Unlabelled Only</SelectItem>
                        <SelectItem value="Positif">Positif</SelectItem>
                        <SelectItem value="Negatif">Negatif</SelectItem>
                        <SelectItem value="Netral">Netral</SelectItem>
                    </SelectContent>
                </Select>
             </div>

             <div className="flex-1" />
             <div className="flex gap-2">
                 <Button variant="outline" onClick={handleAutoCleanAll} disabled={analyzing || loading}>
                     {analyzing ? <Loader2 className="mr-2 animate-spin" /> : <Lightning className="mr-2 w-4 h-4" />}
                     Auto Clean
                 </Button>
                 <Button variant="outline" onClick={handleAutoLabel} disabled={analyzing}>
                     {analyzing ? <Loader2 className="mr-2 animate-spin" /> : <Robot className="mr-2 w-4 h-4" />}
                     Auto Label
                 </Button>
             </div>
         </div>

         {/* Data Table */}
         <div className="overflow-x-auto">
             <table className="w-full text-sm text-left">
                 <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                     <tr>
                         <th className="px-4 py-3 w-10">
                            <input 
                                type="checkbox" 
                                className="rounded border-border bg-background"
                                checked={selectedIds.length === filteredReviews.length && filteredReviews.length > 0}
                                onChange={(e) => handleSelectAll(e.target.checked)}
                            />
                         </th>
                         {/* ... other headers ... */}
                         <th className="px-4 py-3 w-[120px]">Sentiment</th>
                         <th className="px-4 py-3 w-[150px]">Date</th>
                         <th className="px-4 py-3 w-[200px]">Reviewer</th>
                         <th className="px-4 py-3">Comment</th>
                         <th className="px-4 py-3 w-[120px]">Confidence</th>
                         <th className="px-4 py-3 text-right">Actions</th>
                     </tr>
                 </thead>
                 <tbody className="divide-y divide-border">
                     {/* ... loading/empty check ... */}
                     {loading ? (
                         <tr><td colSpan={7} className="text-center p-8"><Loader2 className="animate-spin" /></td></tr>
                     ) : filteredReviews.length === 0 ? (
                         <tr><td colSpan={7} className="text-center p-8">No records.</td></tr>
                     ) : (
                         filteredReviews.map((review) => (
                             <tr key={review.id} className={`hover:bg-muted/30 transition-colors group ${selectedIds.includes(review.id) ? 'bg-muted/50' : ''}`}>
                                 <td className="px-4 py-3">
                                     <input 
                                        type="checkbox" 
                                        className="rounded border-border bg-background" 
                                        checked={selectedIds.includes(review.id)}
                                        onChange={(e) => handleSelectOne(review.id, e.target.checked)}
                                    />
                                 </td>
                                 <td className="px-4 py-3">
                                     <Badge 
                                        variant={review.sentiment === 'Positif' ? 'default' : review.sentiment === 'Negatif' ? 'destructive' : 'secondary'} 
                                        className="font-mono text-xs uppercase"
                                     >
                                         {review.sentiment || 'UNLABELLED'}
                                     </Badge>
                                 </td>
                                 <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">
                                     {new Date(review.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}
                                 </td>
                                 <td className="px-4 py-3 font-medium text-foreground max-w-[150px] truncate" title={review.reviewer}>
                                     {review.reviewer}
                                 </td>
                                 <td className="px-4 py-3 text-muted-foreground max-w-[300px] truncate" title={review.comment}>
                                     "{review.comment}"
                                 </td>
                                 <td className="px-4 py-3">
                                     <div className="flex items-center gap-2">
                                         {review.isManual ? (
                                            <Badge variant="outline" className="text-xs bg-muted text-muted-foreground font-normal">Manual</Badge>
                                         ) : review.confidence !== null && review.confidence !== undefined ? (
                                            <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${review.confidence > 0.8 ? 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400' : 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400'}`}>
                                                {/* Handle both 0-1 and 0-100 ranges gracefully */}
                                                {(review.confidence <= 1 ? review.confidence * 100 : review.confidence).toFixed(1)}%
                                            </span>
                                         ) : (
                                            <span className="text-xs text-muted-foreground">-</span>
                                         )}
                                     </div>
                                 </td>
                                 <td className="px-4 py-3 text-right">
                                     {editingId === review.id ? (
                                         <div className="flex items-center justify-end gap-2">
                                             <Select value={editSentiment} onValueChange={setEditSentiment}>
                                                 <SelectTrigger className="w-[100px] h-7 text-xs">
                                                     <SelectValue placeholder="Label" />
                                                 </SelectTrigger>
                                                 <SelectContent>
                                                     <SelectItem value="Positif">Positif</SelectItem>
                                                     <SelectItem value="Negatif">Negatif</SelectItem>
                                                     <SelectItem value="Netral">Netral</SelectItem>
                                                 </SelectContent>
                                             </Select>
                                             <Button size="icon" variant="ghost" className="h-7 w-7 text-green-500 hover:text-green-600 hover:bg-green-500/10" onClick={() => handleUpdateSentiment(review.id)}>
                                                 <Check className="w-3 h-3" />
                                             </Button>
                                             <Button size="icon" variant="ghost" className="h-7 w-7 text-red-500 hover:text-red-600 hover:bg-red-500/10" onClick={() => setEditingId(null)}>
                                                 <X className="w-3 h-3" />
                                             </Button>
                                         </div>
                                     ) : (
                                         <Button 
                                            variant="ghost" 
                                            className="text-blue-500 hover:text-blue-600 hover:bg-transparent p-0 h-auto font-normal text-sm"
                                            onClick={() => {
                                                setEditingId(review.id);
                                                setEditSentiment(review.sentiment || 'Netral');
                                            }}
                                         >
                                             Edit <CaretDown className="w-3 h-3 ml-1 inline" />
                                         </Button>
                                     )}
                                 </td>
                             </tr>
                         ))
                     )}
                 </tbody>
             </table>
         </div>
         
         <div className="p-4 border-t border-border bg-muted/10 text-xs text-muted-foreground flex justify-between items-center">
             <span>Showing {filteredReviews.length} records</span>
             <div className="flex gap-2">
                 <Button variant="outline" size="sm" disabled>Previous</Button>
                 <Button variant="outline" size="sm" disabled>Next</Button>
             </div>
         </div>
      </div>

      {/* Floating Action Bar */}
      {selectedIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-popover border border-border text-popover-foreground px-6 py-3 rounded-full shadow-xl flex items-center gap-6 animate-in slide-in-from-bottom-5 duration-300 z-50">
           <div className="text-sm font-medium whitespace-nowrap">
              {selectedIds.length} selected
           </div>
           <div className="h-4 w-px bg-background/20" />
           
           <DropdownMenu>
              <DropdownMenuTrigger asChild>
                 <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent text-foreground hover:text-foreground/80 gap-2">
                    <Tag className="w-4 h-4" />
                    Label as...
                 </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                 <DropdownMenuItem onClick={() => handleBulkAction('label', 'Positif')}>Positif</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => handleBulkAction('label', 'Netral')}>Netral</DropdownMenuItem>
                 <DropdownMenuItem onClick={() => handleBulkAction('label', 'Negatif')}>Negatif</DropdownMenuItem>
              </DropdownMenuContent>
           </DropdownMenu>

           <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent text-foreground hover:text-foreground/80 gap-2" onClick={() => handleBulkAction('clean')}>
              <Lightning className="w-4 h-4" />
              Auto Clean
           </Button>

           <Button variant="ghost" size="sm" className="h-auto p-0 hover:bg-transparent text-red-500 hover:text-red-600 gap-2" onClick={() => handleBulkAction('delete')}>
              <Trash className="w-4 h-4" />
              Delete
           </Button>

           <Button size="icon" variant="ghost" className="h-6 w-6 rounded-full hover:bg-muted text-muted-foreground ml-2" onClick={() => setSelectedIds([])}>
               <X className="w-3 h-3" />
           </Button>
        </div>
      )}

      {/* Auto Label Modal */}
      <AutoLabelModal 
         open={showAutoLabelModal} 
         onOpenChange={setShowAutoLabelModal}
         unlabelledReviews={reviews.filter(r => !r.sentiment)}
         onApplyChanges={handleApplyAutoLabels}
         projectId={projectId || ''}
      />
    </div>
  );
};

// End of file
export default ReviewsPage;
