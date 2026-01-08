import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BrainCircuit, Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { ResponsivePie } from '@nivo/pie';

interface Review {
  id: string;
  reviewer: string;
  rating: number;
  comment: string;
  date: string;
  sentiment: string | null;
  confidence: number | null;
  isManual: boolean;
}

interface Product {
  id: string;
  name: string;
  reviewCount: number;
}

const ReviewAnalysisPage = () => {
  const [searchParams] = useSearchParams(); // Expect ?projectId=...
  const projectId = searchParams.get('projectId');
  
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [reviews, setReviews] = useState<Review[]>([]);
  const [analyzing, setAnalyzing] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (projectId) {
      loadProducts(projectId);
    }
  }, [projectId]);

  useEffect(() => {
    if (selectedProductId) {
      loadReviews(selectedProductId);
    }
  }, [selectedProductId]);

  const loadProducts = async (id: string) => {
    try {
      const data = await window.electronAPI.listProducts(id);
      setProducts(data);
      if (data.length > 0 && !selectedProductId) {
        setSelectedProductId(data[0].id);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const loadReviews = async (prodId: string) => {
    setLoading(true);
    try {
      const data = await window.electronAPI.listReviews(prodId);
      setReviews(data);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    if (!selectedProductId) return;
    setAnalyzing(true);
    try {
      await window.electronAPI.bulkAutoFillSentiment(selectedProductId);
      // Reload reviews to see changes
      await loadReviews(selectedProductId);
    } catch (e) {
      alert('Analysis failed');
    } finally {
      setAnalyzing(false);
    }
  };

  // Stats
  const sentimentCounts = reviews.reduce((acc, r) => {
    const s = r.sentiment || 'Unlabelled';
    acc[s] = (acc[s] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  const pieData = [
    { id: 'Positif', label: 'Positif', value: sentimentCounts['Positif'] || 0, color: '#4ade80' },
    { id: 'Negatif', label: 'Negatif', value: sentimentCounts['Negatif'] || 0, color: '#f87171' },
    { id: 'Netral', label: 'Netral', value: sentimentCounts['Netral'] || 0, color: '#94a3b8' },
    { id: 'Unlabelled', label: 'Unlabelled', value: sentimentCounts['Unlabelled'] || 0, color: '#334155' }
  ].filter(d => d.value > 0);

  return (
    <div className="p-8 space-y-8 min-h-screen pb-20">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Review Analysis</h1>
        <p className="text-slate-400">AI-powered sentiment analysis of customer feedback.</p>
      </div>

      {/* Controls */}
      <div className="flex items-center gap-4 bg-slate-900 p-4 rounded-lg border border-slate-800">
        <Select value={selectedProductId} onValueChange={setSelectedProductId}>
          <SelectTrigger className="w-[400px] bg-slate-950 border-slate-700">
            <SelectValue placeholder="Select Product" />
          </SelectTrigger>
          <SelectContent className="bg-slate-900 border-slate-800 text-slate-100">
            {products.map(p => (
              <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Button 
          onClick={handleAnalyze} 
          disabled={analyzing || !selectedProductId}
          className="bg-purple-600 hover:bg-purple-700 text-white"
        >
          {analyzing ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <BrainCircuit className="mr-2 h-4 w-4" />}
          Run AI Analysis
        </Button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sentiment Chart */}
        <Card className="lg:col-span-1 bg-slate-900 border-slate-800 min-h-[400px]">
          <CardHeader>
            <CardTitle>Sentiment Distribution</CardTitle>
          </CardHeader>
          <CardContent className="h-[300px]">
             {pieData.length > 0 ? (
               <ResponsivePie
                 data={pieData}
                 margin={{ top: 20, right: 20, bottom: 40, left: 20 }}
                 innerRadius={0.5}
                 padAngle={0.7}
                 cornerRadius={3}
                 activeOuterRadiusOffset={8}
                 colors={{ datum: 'data.color' }}
                 borderWidth={1}
                 borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
                 arcLinkLabelsSkipAngle={10}
                 arcLinkLabelsTextColor="#94a3b8"
                 arcLabelsSkipAngle={10}
                 theme={{
                   tooltip: { container: { color: '#000' } }
                 }}
               />
             ) : (
               <div className="flex items-center justify-center h-full text-slate-500">No data available</div>
             )}
          </CardContent>
        </Card>

        {/* Reviews List */}
        <Card className="lg:col-span-2 bg-slate-900 border-slate-800 h-[600px] flex flex-col">
          <CardHeader>
            <CardTitle>Customer Reviews ({reviews.length})</CardTitle>
            <CardDescription>Real data from Tokopedia</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 overflow-auto pr-2 space-y-4">
             {loading ? (
               <div className="text-center py-10">Loading reviews...</div>
             ) : (
               reviews.map(review => (
                 <div key={review.id} className="p-4 rounded-lg bg-slate-950/50 border border-slate-800">
                   <div className="flex justify-between items-start mb-2">
                     <div className="flex items-center gap-2">
                       <span className="font-bold text-sm text-slate-300">{review.reviewer}</span>
                       <span className="text-xs text-slate-500">{review.date}</span>
                     </div>
                     <Badge variant={review.sentiment} className="capitalize">
                       {review.sentiment || 'Unlabelled'}
                     </Badge>
                   </div>
                   <p className="text-sm text-slate-400 mb-2">"{review.comment}"</p>
                   <div className="flex items-center gap-4 text-xs text-slate-600">
                     <div className="flex items-center gap-1 text-yellow-500">
                       {'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}
                     </div>
                     {review.confidence && (
                       <span title="AI Confidence Score">
                         Confidence: {Math.round(review.confidence)}%
                       </span>
                     )}
                   </div>
                 </div>
               ))
             )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ReviewAnalysisPage;
