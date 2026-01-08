import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  ArrowLeft, 
  ArrowSquareOut as ExternalLink, 
  ChartBar as BarChart3, 
  TrendUp as TrendingUp, 
  CurrencyDollar as DollarSign, 
  Package, 
  Info,
  CaretDown,
  Globe,
  Robot
} from '@phosphor-icons/react';
import { ResponsiveBar } from '@nivo/bar';
import { Separator } from '@/components/ui/separator';

interface Product {
  id: string;
  name: string;
  price: number;
  soldCount: number;
  rating: number;
  reviewCount: number;
  storeName?: string;
  imageUrl?: string;
  sourceUrl?: string;
  sentiment?: string;
  segmentation?: string;
}

const DashboardPage = () => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const [products, setProducts] = useState<Product[]>([]);
  const [projectName, setProjectName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();
  const [timeRange, setTimeRange] = useState('7 Days');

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
    } catch (error) {
      console.error('Failed to load dashboard data', error);
    } finally {
      setLoading(false);
    }
  };

  // KPIs
  const totalSales = products.reduce((acc, curr) => acc + curr.soldCount, 0);
  const totalReviews = products.reduce((acc, curr) => acc + (curr.reviewCount || 0), 0);
  const chartData = products.slice(0, 10).map(p => ({
    name: p.name.substring(0, 15) + '...',
    sales: p.soldCount,
    reviews: p.reviewCount
  }));

  if (!projectId) return <div className="p-8">No project selected.</div>;

  return (
    <div className="p-8 max-w-7xl mx-auto space-y-8">
      {/* Top Header Section */}
      <div className="space-y-4">
        <div>
           <div className="text-sm font-medium text-muted-foreground mb-1">Overview</div>
           <h1 className="text-3xl font-heading font-bold tracking-tight text-foreground">{projectName}</h1>
           <p className="text-muted-foreground mt-2 max-w-3xl">
              Monitor competitive landscape and performance for {projectName}. Configure analysis parameters and crawl settings from the menu.
           </p>
        </div>
        
        <Button variant="outline" className="gap-2 text-blue-500 border-blue-500/20 hover:bg-blue-500/10 hover:text-blue-600">
           <Info className="w-4 h-4" />
           Review analysis fundamentals
        </Button>
      </div>

      {/* Time Range Selector */}
      <div className="flex items-center gap-6 text-sm border-b border-border pb-4">
         {['24 Hours', '7 Days', '30 Days'].map(range => (
             <button 
                key={range}
                onClick={() => setTimeRange(range)}
                className={`font-medium transition-colors ${timeRange === range ? 'text-blue-500' : 'text-muted-foreground hover:text-foreground'}`}
             >
                {range}
             </button>
         ))}
         <div className="ml-auto text-xs text-muted-foreground uppercase tracking-wider">
            {new Date().toLocaleDateString()} — {new Date(Date.now() + 86400000).toLocaleDateString()}
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-12">
         {/* Main Charts Column */}
         <div className="lg:col-span-2 space-y-12">
            
            {/* Chart 1: Sales Volume */}
            <div className="space-y-4">
               <div>
                  <h3 className="text-lg font-medium text-muted-foreground">Sales Volume</h3>
                  <div className="text-3xl font-bold text-foreground mt-1">{totalSales.toLocaleString()}</div>
               </div>
               <div className="h-[200px] w-full border-b border-border border-dashed relative group">
                  {/* Placeholder visualization for chart lines */}
                  <div className="absolute inset-0 flex items-end justify-between px-2 pb-px">
                      {chartData.map((d, i) => (
                          <div key={i} className="w-full mx-1 bg-blue-500/20 hover:bg-blue-500 h-full transition-all rounded-t-sm" style={{ height: `${Math.random() * 80 + 20}%` }}></div>
                      ))}
                  </div>
                  <div className="absolute bottom-0 w-full h-px bg-blue-500">
                      <div className="absolute -top-1 left-0 w-2 h-2 bg-blue-500 rounded-full"></div>
                      <div className="absolute -top-1 right-0 w-2 h-2 bg-blue-500 rounded-full"></div>
                  </div>
               </div>
            </div>

            {/* Chart 2: Reviews */}
            <div className="space-y-4">
               <div>
                  <h3 className="text-lg font-medium text-muted-foreground">Total Reviews</h3>
                  <div className="text-3xl font-bold text-foreground mt-1">{totalReviews.toLocaleString()}</div>
               </div>
               <div className="h-[200px] w-full border-b border-border border-dashed relative">
                   <div className="absolute inset-0 flex items-end justify-between px-2 pb-px">
                      {chartData.map((d, i) => (
                          <div key={i} className="w-full mx-1 bg-indigo-500/20 hover:bg-indigo-500 h-full transition-all rounded-t-sm" style={{ height: `${Math.random() * 60 + 10}%` }}></div>
                      ))}
                  </div>
                  <div className="absolute bottom-0 w-full h-px bg-indigo-500"></div>
               </div>
            </div>

            <div className="space-y-2">
                <h3 className="text-lg font-medium text-muted-foreground">Percent Cached (Sentiment)</h3>
                <div className="text-3xl font-bold text-foreground">N/A</div>
                <div className="h-[100px] w-full border-b border-border border-dashed flex items-end pb-px">
                    <div className="w-full bg-slate-800/10 h-px"></div>
                </div>
            </div>

         </div>

         {/* Right Sidebar Column */}
         <div className="space-y-10">
            {/* Quick Actions / DNS Equivalent */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-foreground">Quick Actions</h3>
                <div className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                       <span className="text-muted-foreground">Export Status</span>
                       <span className="text-foreground font-medium">Ready</span>
                    </div>
                     <Separator />
                    <Button variant="link" className="p-0 h-auto text-blue-500">Configure Exports</Button>
                </div>
            </div>

            {/* Control Crawlers Block */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-foreground">Control Data Sources</h3>
                <p className="text-sm text-muted-foreground">
                    Manage how CompetInsight crawls competitor data. Block specific domains or set rate limits.
                </p>
                
                <div className="space-y-3">
                    <div className="border border-border rounded-md p-3 bg-card">
                        <div className="flex items-center justify-between mb-2">
                             <div className="font-medium text-sm">Block on all pages</div>
                             <CaretDown className="w-4 h-4 text-muted-foreground" />
                        </div>
                    </div>
                     <Button variant="link" className="p-0 h-auto text-blue-500 text-sm">See list of sources and learn more <ExternalLink className="inline w-3 h-3 ml-1" /></Button>
                </div>
            </div>

            {/* Robots.txt Equivalent */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold text-foreground">Manage Analysis Rules</h3>
                <p className="text-sm text-muted-foreground">
                    Set how the NLP engine interprets sentiment. Customize keywords and stop words.
                </p>
                
                 <div className="border border-border rounded-md p-3 bg-card">
                    <div className="flex items-center justify-between">
                            <div className="font-medium text-sm">Strict Sentiment Analysis</div>
                            <CaretDown className="w-4 h-4 text-muted-foreground" />
                    </div>
                 </div>
                 <Button variant="link" className="p-0 h-auto text-blue-500 text-sm">Learn more <ExternalLink className="inline w-3 h-3 ml-1" /></Button>
            </div>

         </div>
      </div>
    </div>
  );
};

export default DashboardPage;
