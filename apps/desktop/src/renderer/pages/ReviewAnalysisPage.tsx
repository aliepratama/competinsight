import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'; // Keeping for sentiment tabs
import { BrainCircuit, Loader2, Bot } from 'lucide-react';
import ReactWordcloud from 'react-wordcloud';
import { ResponsivePie } from '@nivo/pie';
import { useTheme } from '@/components/ThemeProvider';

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
  const { theme } = useTheme();
  const [searchParams] = useSearchParams();
  // const projectId = searchParams.get('projectId'); // Not strictly needed unless fetching project details
  const productId = searchParams.get('productId');
  
  // const [products, setProducts] = useState<Product[]>([]); // Removed
  // const [selectedProductId, setSelectedProductId] = useState<string>(''); // Removed
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(false);

  // Analysis State
  const [topTerms, setTopTerms] = useState<any[]>([]);
  const [wordCloudData, setWordCloudData] = useState<Record<string, any[]>>({});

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
      loadTopTerms(data);
    } finally {
      setLoading(false);
    }
  };

  const loadTopTerms = async (currentReviews: Review[]) => {
    try {
       const terms = await window.electronAPI.invoke('analyze:terms', currentReviews);
       setTopTerms(terms);
       
       // Load Word Cloud
       const wcData = await window.electronAPI.invoke('analyze:wordcloud', currentReviews);
       setWordCloudData(wcData);
    } catch(e) { console.error(e); }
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

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 min-h-screen pb-20 animate-in fade-in duration-500">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">Review Analysis</h1>
          <p className="text-muted-foreground mt-1">AI-powered sentiment analysis.</p>
        </div>
        
        {/* Project Selection / Context Switcher */}
        {/* Managed globally in ProjectLayout now */}
      </div>

      <div className="space-y-6 animate-in fade-in duration-300">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-1 space-y-6">
              <Card className="min-h-[300px]">
                <CardHeader>
                  <CardTitle>Sentiment Distribution</CardTitle>
                </CardHeader>
                <CardContent className="h-[250px]">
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
                       arcLinkLabelsTextColor={isDark ? "#94a3b8" : "#475569"}
                       arcLabelsSkipAngle={10}
                       theme={{
                          text: { fill: isDark ? '#e2e8f0' : '#334155' },
                          tooltip: { container: { background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a' } }
                       }}
                     />
                   ) : (
                     <div className="flex items-center justify-center h-full text-muted-foreground">No data available</div>
                   )}
                </CardContent>
              </Card>

              <Card>
                 <CardHeader>
                   <CardTitle>Top Keywords (TF-IDF)</CardTitle>
                   <CardDescription>Most significant terms</CardDescription>
                 </CardHeader>
                 <CardContent>
                    <div className="space-y-2">
                       {topTerms.length === 0 && <p className="text-sm text-muted-foreground">No terms analyzed.</p>}
                       {topTerms.map((t, i) => (
                          <div key={i} className="flex justify-between items-center text-sm border-b border-border/50 pb-1 last:border-0">
                             <span className="font-medium">{t.term}</span>
                             <Badge variant="secondary">{t.score.toFixed(2)}</Badge>
                          </div>
                       ))}
                    </div>
                 </CardContent>
              </Card>
            </div>

            <Card className="lg:col-span-2 h-[600px] flex flex-col">
              <CardHeader>
                <CardTitle>Customer Voice (Word Cloud)</CardTitle>
                <CardDescription>Dominant words by sentiment</CardDescription>
              </CardHeader>
              <CardContent className="flex-1 overflow-hidden">
                 {(() => {
                    const unlabelledCount = reviews.filter(r => !r.sentiment).length;
                    const hasUnlabelled = unlabelledCount > 0;
                    
                    if (hasUnlabelled) {
                       return (
                          <div className="h-full flex flex-col items-center justify-center text-center space-y-4 p-8">
                             <div className="bg-muted p-6 rounded-full">
                                <Bot className="w-12 h-12 text-muted-foreground" />
                             </div>
                             <div>
                                <h3 className="text-xl font-bold">Analysis Required</h3>
                                <p className="text-muted-foreground mt-2 max-w-md">
                                   We found {unlabelledCount} unlabelled reviews. Please use "Auto Label" in the Reviews page to generate insights.
                                </p>
                             </div>
                             <Button onClick={() => window.location.hash = '#/reviews'} variant="outline">
                                Go to Reviews Page
                             </Button>
                          </div>
                       );
                    }

                    return (
                       <Tabs defaultValue="Positif" className="h-full flex flex-col">
                          <TabsList className="grid w-full grid-cols-3 mb-4">
                             <TabsTrigger value="Positif" className="data-[state=active]:bg-green-100 data-[state=active]:text-green-900 dark:data-[state=active]:bg-green-900/30 dark:data-[state=active]:text-green-300">Positif</TabsTrigger>
                             <TabsTrigger value="Negatif" className="data-[state=active]:bg-red-100 data-[state=active]:text-red-900 dark:data-[state=active]:bg-red-900/30 dark:data-[state=active]:text-red-300">Negatif</TabsTrigger>
                             <TabsTrigger value="Netral" className="data-[state=active]:bg-slate-100 data-[state=active]:text-slate-900 dark:data-[state=active]:bg-slate-800 dark:data-[state=active]:text-slate-300">Netral</TabsTrigger>
                          </TabsList>
                          {['Positif', 'Negatif', 'Netral'].map(sentiment => (
                             <TabsContent key={sentiment} value={sentiment} className="flex-1 h-full relative">
                                {wordCloudData[sentiment] && wordCloudData[sentiment].length > 0 ? (
                                   <div className="h-full w-full absolute inset-0">
                                      <ReactWordcloud 
                                         words={wordCloudData[sentiment]}
                                         options={{
                                            rotations: 2,
                                            rotationAngles: [-90, 0],
                                            fontSizes: [20, 90], 
                                            enableTooltip: true,
                                            deterministic: true,
                                            fontFamily: 'DM Sans',
                                            fontStyle: 'normal',
                                            fontWeight: 'normal', 
                                            scale: 'log',
                                            spiral: 'rectangular',
                                            padding: 1,
                                            transitionDuration: 1000,
                                            colors: sentiment === 'Positif' 
                                               ? ['#2dd4bf', '#14b8a6', '#0d9488', '#0f766e', '#115e59'] 
                                               : sentiment === 'Negatif'
                                               ? ['#f87171', '#ef4444', '#dc2626', '#b91c1c', '#991b1b']
                                               : ['#94a3b8', '#64748b', '#475569', '#334155', '#1e293b'],
                                         }}
                                      />
                                   </div>
                                ) : (
                                   <div className="h-full flex items-center justify-center text-muted-foreground italic">
                                      No data for this sentiment.
                                   </div>
                                )}
                             </TabsContent>
                          ))}
                       </Tabs>
                    );
                 })()}
              </CardContent>
            </Card>
          </div>
      </div>
    </div>
  );
};

export default ReviewAnalysisPage;
