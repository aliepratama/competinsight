import React, { useEffect, useState, useMemo } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  ArrowUpRight, 
  TrendUp, 
  TrendDown, 
  Minus,
  ChatsCircle,
  Users,
  Storefront,
  CalendarCheck
} from '@phosphor-icons/react';
import { ResponsiveLine } from '@nivo/line';
import { ResponsivePie } from '@nivo/pie';
import { useTheme } from '@/components/ThemeProvider';
import { Separator } from '@/components/ui/separator';
import { Badge } from '@/components/ui/badge';
import { Loader2 } from 'lucide-react';

interface Product {
  id: string;
  name: string;
  price: number;
  reviewCount: number;
  rating: number; // 0-5
}

interface Review {
  id: string;
  date: string | Date; // Can be string from JSON serialization
  sentiment: 'Positif' | 'Negatif' | 'Netral' | null;
  rating: number;
  reviewer: string;
  comment: string;
  confidence?: number;
  isManual: boolean;
}

const DashboardPage = () => {
  const { theme } = useTheme();
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const [projectName, setProjectName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  
  const [products, setProducts] = useState<Product[]>([]);
  const [allReviews, setAllReviews] = useState<Review[]>([]);

  useEffect(() => {
    if (projectId) {
      loadData(projectId);
    }
  }, [projectId]);

  const loadData = async (id: string) => {
    try {
      setLoading(true);
      const project = await window.electronAPI.getProject(id);
      setProjectName(project?.name || 'Unknown Project');
      
      const prodData = await window.electronAPI.listProducts(id);
      setProducts(prodData);

      // Fetch reviews for all products to aggregate data
      // Note: In a real large-scale app, this aggregation should happen on the backend
      const reviewPromises = prodData.map(p => window.electronAPI.listReviews(p.id));
      const reviewsResult = await Promise.all(reviewPromises);
      const flattened = reviewsResult.flat();
      setAllReviews(flattened);
      
    } catch (error) {
      console.error('Failed to load dashboard data', error);
    } finally {
      setLoading(false);
    }
  };

  // --- Aggregations ---
  const kpi = useMemo(() => {
    const totalReviews = allReviews.length;
    const totalProducts = products.length;
    
    // Average Rating
    const avgRating = totalReviews > 0 
       ? (allReviews.reduce((acc, r) => acc + (r.rating || 0), 0) / totalReviews).toFixed(1)
       : 0;

    // Sentiment Breakdown
    const labeled = allReviews.filter(r => r.sentiment);
    const positive = labeled.filter(r => r.sentiment === 'Positif').length;
    const negative = labeled.filter(r => r.sentiment === 'Negatif').length;
    const neutral = labeled.filter(r => r.sentiment === 'Netral').length;
    
    // Sentiment Score (Simple Net Promoter-ish: %Pos - %Neg)
    const totalLabeled = labeled.length || 1;
    const sentimentScore = Math.round(((positive - negative) / totalLabeled) * 100);

    return { totalReviews, totalProducts, avgRating, positive, negative, neutral, sentimentScore, totalLabeled };
  }, [allReviews, products]);

  const trendData = useMemo(() => {
    // Group by Date (YYYY-MM-DD)
    const grouped: Record<string, { Positif: number, Negatif: number, Netral: number }> = {};
    
    allReviews.forEach(r => {
       // Handle both string and Date objects for date field
       let dateStr = '';
       if (r.date instanceof Date) {
           dateStr = r.date.toISOString().split('T')[0];
       } else if (typeof r.date === 'string') {
           // Handle ISO string or YYYY-MM-DD
           dateStr = r.date.substring(0, 10);
       }
       
       if (!dateStr) return;
       
       if (!grouped[dateStr]) grouped[dateStr] = { Positif: 0, Negatif: 0, Netral: 0 };
       if (r.sentiment) {
           grouped[dateStr][r.sentiment as 'Positif' | 'Negatif' | 'Netral']++;
       }
    });

    // Convert to Nivo Line format
    // Sort dates
    const dates = Object.keys(grouped).sort().slice(-14); // Last 14 days with data
    
    return [
       {
           id: 'Positif',
           data: dates.map(d => ({ x: d, y: grouped[d].Positif }))
       },
       {
           id: 'Negatif',
           data: dates.map(d => ({ x: d, y: grouped[d].Negatif }))
       },
       {
           id: 'Netral',
           data: dates.map(d => ({ x: d, y: grouped[d].Netral }))
       }
    ];
  }, [allReviews]);

  const isDark = theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);

  if (loading) {
     return <div className="flex h-screen items-center justify-center"><Loader2 className="w-8 h-8 animate-spin text-primary" /></div>;
  }

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      {/* Header */}
      <div className="flex justify-between items-end">
        <div>
           <div className="text-sm font-medium text-muted-foreground mb-1">Dashboard</div>
           <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">{projectName}</h1>
           <p className="text-muted-foreground mt-1">
              Data last updated: <span className="font-mono text-foreground">{new Date().toLocaleDateString()}</span>
           </p>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-9 gap-2">
               <CalendarCheck className="w-4 h-4" /> 
               Last 30 Days
            </Button>
            <Button size="sm" className="h-9 gap-2" onClick={() => navigate(`/export?projectId=${projectId}`)}>
               <ArrowUpRight className="w-4 h-4" />
               Generate Report
            </Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
               <CardTitle className="text-sm font-medium">Total Reviews</CardTitle>
               <ChatsCircle className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
               <div className="text-2xl font-bold">{kpi.totalReviews.toLocaleString()}</div>
               <p className="text-xs text-muted-foreground mt-1">Across {kpi.totalProducts} products</p>
            </CardContent>
         </Card>
         
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
               <CardTitle className="text-sm font-medium">Sentiment Score</CardTitle>
               {kpi.sentimentScore > 0 ? <TrendUp className="h-4 w-4 text-green-500" /> : <TrendDown className="h-4 w-4 text-red-500" />}
            </CardHeader>
            <CardContent>
               <div className={`text-2xl font-bold ${kpi.sentimentScore > 0 ? 'text-green-600' : kpi.sentimentScore < 0 ? 'text-red-600' : 'text-foreground'}`}>
                   {kpi.sentimentScore > 0 ? '+' : ''}{kpi.sentimentScore}
               </div>
               <p className="text-xs text-muted-foreground mt-1">Net Sentiment (Pos - Neg)</p>
            </CardContent>
         </Card>

         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
               <CardTitle className="text-sm font-medium">Avg Review Rating</CardTitle>
               <div className="h-4 w-4 font-mono text-xs text-amber-500">★</div>
            </CardHeader>
            <CardContent>
               <div className="text-2xl font-bold">{kpi.avgRating}</div>
               <p className="text-xs text-muted-foreground mt-1">/ 5.0 Average</p>
            </CardContent>
         </Card>
         
         <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
               <CardTitle className="text-sm font-medium">Coverage</CardTitle>
               <Storefront className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
               <div className="text-2xl font-bold">{products.length}</div>
               <p className="text-xs text-muted-foreground mt-1">Active Products Tracked</p>
            </CardContent>
         </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
         {/* Main Chart: Trend */}
         <Card className="lg:col-span-2">
            <CardHeader>
               <CardTitle>Sentiment Trend</CardTitle>
               <CardDescription>Daily volume of positive vs negative reviews (Last 14 days data)</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px]">
               {trendData[0].data.length > 0 ? (
                  <ResponsiveLine
                    data={trendData}
                    margin={{ top: 20, right: 20, bottom: 50, left: 50 }}
                    xScale={{ type: 'point' }}
                    yScale={{ type: 'linear', min: 'auto', max: 'auto', stacked: false, reverse: false }}
                    curve="monotoneX"
                    axisTop={null}
                    axisRight={null}
                    axisBottom={{
                        tickSize: 5,
                        tickPadding: 5,
                        tickRotation: -45,
                        legend: '',
                        legendOffset: 36,
                        legendPosition: 'middle',
                        truncateTickAt: 0
                    }}
                    axisLeft={{
                        tickSize: 5,
                        tickPadding: 5,
                        tickRotation: 0,
                        legend: 'Reviews',
                        legendOffset: -40,
                        legendPosition: 'middle'
                    }}
                    colors={['#22c55e', '#ef4444', '#94a3b8']} // Pos, Neg, Neu
                    lineWidth={3}
                    pointSize={8}
                    pointColor={{ theme: 'background' }}
                    pointBorderWidth={2}
                    pointBorderColor={{ from: 'serieColor' }}
                    pointLabelYOffset={-12}
                    useMesh={true}
                    theme={{
                        text: { fill: isDark ? '#e2e8f0' : '#334155' },
                        tooltip: { container: { background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a', border: '1px solid #334155' } },
                        crosshair: { line: { stroke: isDark ? '#e2e8f0' : '#334155' } },
                        axis: { ticks: { text: { fill: isDark ? '#94a3b8' : '#64748b' } } },
                        grid: { line: { stroke: isDark ? '#334155' : '#e2e8f0' } }
                    }}
                  />
               ) : (
                  <div className="flex h-full items-center justify-center text-muted-foreground">
                     Not enough time-series data to display trend.
                  </div>
               )}
            </CardContent>
         </Card>
      
         <Card>
            <CardHeader>
               <CardTitle>Sentiment Distribution</CardTitle>
               <CardDescription>Overall breakdown</CardDescription>
            </CardHeader>
            <CardContent className="h-[350px]">
               {kpi.totalLabeled > 0 ? (
                   <ResponsivePie
                        data={[
                          { id: 'Positif', label: 'Positif', value: kpi.positive, color: '#22c55e' },
                          { id: 'Negatif', label: 'Negatif', value: kpi.negative, color: '#ef4444' },
                          { id: 'Netral', label: 'Netral', value: kpi.neutral, color: '#94a3b8' }
                        ]}
                        margin={{ top: 20, right: 20, bottom: 40, left: 20 }}
                        innerRadius={0.6}
                        padAngle={2}
                        cornerRadius={4}
                        activeOuterRadiusOffset={8}
                        colors={{ datum: 'data.color' }}
                        borderWidth={1}
                        borderColor={{ from: 'color', modifiers: [['darker', 0.2]] }}
                        enableArcLinkLabels={false}
                        arcLabelsTextColor="#ffffff"
                        theme={{
                            text: { fill: isDark ? '#e2e8f0' : '#334155' },
                            tooltip: { container: { background: isDark ? '#1e293b' : '#ffffff', color: isDark ? '#f8fafc' : '#0f172a' } }
                        }}
                        legends={[
                            {
                                anchor: 'bottom',
                                direction: 'row',
                                justify: false,
                                translateX: 0,
                                translateY: 30,
                                itemsSpacing: 0,
                                itemWidth: 80,
                                itemHeight: 18,
                                itemTextColor: isDark ? '#94a3b8' : '#64748b',
                                itemDirection: 'left-to-right',
                                itemOpacity: 1,
                                symbolSize: 12,
                                symbolShape: 'circle'
                            }
                        ]}
                   />
               ) : (
                   <div className="flex h-full items-center justify-center text-muted-foreground">
                      No labelled data available.
                   </div>
               )}
            </CardContent>
         </Card>
      </div>

      {/* Product Performance Table */}
      <Card>
         <CardHeader>
            <CardTitle>Product Performance Summary</CardTitle>
         </CardHeader>
         <CardContent>
            <div className="space-y-4">
               {products.slice(0, 5).map(product => {
                  // Calculate sentiment for this product specifically
                  const pReviews = allReviews.filter(r => false /* In a real app we'd map reviews to product ID properly */); 
                  // Optimization: Since we flattened specific Product Calls, we don't know which review belongs to which in this flattened array simply (missing product_id in Review interface above for flattened list).
                  // For now, let's just show simple metadata as we can't easily cross-reference without fetching review.product_id
                  return (
                     <div key={product.id} className="flex items-center justify-between border-b border-border/50 pb-4 last:border-0 last:pb-0">
                         <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded bg-muted flex items-center justify-center">
                                <Storefront className="w-5 h-5 text-muted-foreground" />
                            </div>
                            <div>
                               <div className="font-medium">{product.name}</div>
                               <div className="text-xs text-muted-foreground">{product.reviewCount} reviews • {product.price.toLocaleString('id-ID', { style: 'currency', currency: 'IDR' })}</div>
                            </div>
                         </div>
                         <div className="flex items-center gap-4">
                            <div className="text-right">
                               <div className="text-sm font-medium">{product.rating} ★</div>
                               <div className="text-xs text-muted-foreground">Rating</div>
                            </div>
                            <Button variant="ghost" size="sm" onClick={() => navigate(`/reviews?projectId=${projectId}&productId=${product.id}`)}>
                               Analysis
                            </Button>
                         </div>
                     </div>
                  );
               })}
               {products.length === 0 && <div className="text-center text-muted-foreground py-4">No products found.</div>}
            </div>
         </CardContent>
      </Card>
    </div>
  );
};

export default DashboardPage;
