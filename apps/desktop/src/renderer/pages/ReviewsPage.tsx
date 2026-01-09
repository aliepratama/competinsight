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
  Tag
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
  const [analyzing, setAnalyzing] = useState(false);

  // Editing State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSentiment, setEditSentiment] = useState<string>('Netral');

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

  const handleAutoLabel = async () => {
    if (!productId) return;
    setAnalyzing(true);
    try {
      await window.electronAPI.bulkAutoFillSentiment(productId);
      await loadReviews(productId);
    } catch (e) {
      alert('Auto-labeling failed: ' + e);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleUpdateSentiment = async (id: string) => {
    try {
      await window.electronAPI.updateReviewSentiment(id, editSentiment, true);
      setReviews(prev => prev.map(r => r.id === id ? { ...r, sentiment: editSentiment, isManual: true } : r));
      setEditingId(null);
    } catch (e) {
      console.error('Failed to update', e);
    }
  };

  const filteredReviews = useMemo(() => {
    return reviews.filter(r => 
      r.reviewer.toLowerCase().includes(searchQuery.toLowerCase()) || 
      r.comment.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [reviews, searchQuery]);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-6 min-h-screen pb-20 animate-in fade-in duration-300">
      
      {/* Header Section */}
      <div className="space-y-1">
         <div className="text-sm font-medium text-muted-foreground">Data Management</div>
         <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Customer Reviews</h1>
         <p className="text-muted-foreground max-w-4xl">
             Manage and label customer reviews to improve sentiment analysis accuracy.
         </p>
         <Button variant="outline" size="sm" className="mt-2 text-blue-500 border-blue-500/20 hover:bg-blue-500/10 hover:text-blue-600 h-8 gap-2">
            <Info className="w-4 h-4" /> Labelling Guidelines
         </Button>
      </div>

      {/* Main Content Card (Cloudflare Style) */}
      <div className="border border-border rounded-lg bg-card shadow-sm overflow-hidden">
         
         {/* Card Header / Toolbar */}
         <div className="p-4 border-b border-border bg-muted/20 space-y-4">
             <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                 <div>
                     <h3 className="font-semibold text-foreground">Review Dataset</h3>
                    <p className="text-sm text-muted-foreground mt-1">View, search, and manually correct sentiment labels. Changes are saved automatically.</p>
                 </div>
             </div>

             <div className="flex flex-col sm:flex-row gap-3">
                 <Button variant="outline" className="text-blue-500 border-blue-500/20 hover:bg-blue-500/10 hover:text-blue-600 bg-background">
                    <Funnel className="w-4 h-4 mr-2" /> Add filter
                 </Button>
                 <div className="relative flex-1">
                    <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground w-4 h-4" />
                    <Input 
                      placeholder="Search Reviews, Comment, or Reviewer..." 
                      className="pl-9 bg-background border-border"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                 </div>
                 
                 <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2">
                         {analyzing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Tag className="w-4 h-4" />}
                         Label Review <CaretDown className="w-3 h-3 opacity-50" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-[160px]">
                      <DropdownMenuItem onClick={handleAutoLabel} disabled={analyzing || !productId}>
                         <Lightning className="w-4 h-4 mr-2 text-purple-500" />
                         Auto Label
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={() => alert("Manual label definition feature coming soon!")}>
                         <PencilSimple className="w-4 h-4 mr-2 text-blue-500" />
                         Define Label
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                 </DropdownMenu>
             </div>
         </div>

         {/* Data Table */}
         <div className="overflow-x-auto">
             <table className="w-full text-sm text-left">
                 <thead className="bg-muted/50 text-xs uppercase text-muted-foreground font-medium">
                     <tr>
                         <th className="px-4 py-3 w-10"></th>
                         <th className="px-4 py-3 w-[120px]">Sentiment</th>
                         <th className="px-4 py-3 w-[150px]">Date</th>
                         <th className="px-4 py-3 w-[200px]">Reviewer</th>
                         <th className="px-4 py-3">Comment</th>
                         <th className="px-4 py-3 w-[120px]">Confidence</th>
                         <th className="px-4 py-3 text-right">Actions</th>
                     </tr>
                 </thead>
                 <tbody className="divide-y divide-border">
                     {loading ? (
                         <tr>
                             <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                                 <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2" />
                                 Loading records...
                             </td>
                         </tr>
                     ) : filteredReviews.length === 0 ? (
                         <tr>
                             <td colSpan={7} className="px-4 py-8 text-center text-muted-foreground">
                                 No records found matching your search.
                             </td>
                         </tr>
                     ) : (
                         filteredReviews.map((review) => (
                             <tr key={review.id} className="hover:bg-muted/30 transition-colors group">
                                 <td className="px-4 py-3">
                                     <input type="checkbox" className="rounded border-border bg-background" />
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
    </div>
  );
};

export default ReviewsPage;
