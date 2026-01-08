import React, { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ArrowLeft, ExternalLink, BarChart3, TrendingUp, DollarSign, Package, BrainCircuit } from 'lucide-react';
import { ResponsiveBar } from '@nivo/bar';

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

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR' }).format(amount);
};

const DashboardPage = () => {
  const [searchParams] = useSearchParams();
  const projectId = searchParams.get('projectId');
  const [products, setProducts] = useState<Product[]>([]);
  const [projectName, setProjectName] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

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
  const totalProducts = products.length;
  const totalSales = products.reduce((acc, curr) => acc + curr.soldCount, 0);
  const totalRevenue = products.reduce((acc, curr) => acc + (curr.price * curr.soldCount), 0);
  const avgPrice = totalProducts > 0 ? products.reduce((acc, curr) => acc + curr.price, 0) / totalProducts : 0;

  // Chart Data: Top 10 Products by Sales
  const chartData = [...products]
    .sort((a, b) => b.soldCount - a.soldCount)
    .slice(0, 10)
    .map(p => ({
      name: p.name.length > 20 ? p.name.substring(0, 20) + '...' : p.name,
      sales: p.soldCount,
      price: p.price
    }));

  if (!projectId) {
    return <div className="p-8">No project selected.</div>;
  }

  return (
    <div className="p-8 space-y-8 min-h-screen pb-20">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" onClick={() => navigate('/')}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <h1 className="text-3xl font-bold tracking-tight">{projectName} Dashboard</h1>
          <p className="text-slate-400">Market intelligence overview.</p>
        </div>
        <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate(`/analysis?projectId=${projectId}`)}>
              <BrainCircuit className="mr-2 h-4 w-4" />
              Analysis
            </Button>
            <Button className="bg-green-600 hover:bg-green-700" onClick={async () => {
              if (projectId) {
                  try {
                    setLoading(true); // Reusing loading state for feedback
                    const res = await window.electronAPI.exportProject(projectId);
                    alert(res);
                  } catch (e) {
                    alert('Export failed');
                  } finally {
                    setLoading(false);
                  }
              }
            }}>
              <ExternalLink className="mr-2 h-4 w-4" />
              Export .xlsx
            </Button>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-20 text-slate-500">Loading data...</div>
      ) : (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2 text-slate-400">
                <CardTitle className="text-sm font-medium">Total Products</CardTitle>
                <Package className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{totalProducts}</div>
              </CardContent>
            </Card>
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2 text-slate-400">
                <CardTitle className="text-sm font-medium">Total Volume (Sales)</CardTitle>
                <BarChart3 className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-blue-400">{totalSales.toLocaleString()}</div>
              </CardContent>
            </Card>
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2 text-slate-400">
                <CardTitle className="text-sm font-medium">Est. Revenue</CardTitle>
                <TrendingUp className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-green-400">{formatCurrency(totalRevenue)}</div>
              </CardContent>
            </Card>
            <Card className="bg-slate-900 border-slate-800">
              <CardHeader className="flex flex-row items-center justify-between pb-2 text-slate-400">
                <CardTitle className="text-sm font-medium">Avg. Price</CardTitle>
                <DollarSign className="h-4 w-4" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold text-white">{formatCurrency(avgPrice)}</div>
              </CardContent>
            </Card>
          </div>

          {/* Charts */}
          {products.length > 0 && (
            <Card className="col-span-4 bg-slate-900 border-slate-800 h-[400px]">
              <CardHeader>
                <CardTitle>Top 10 Selling Products</CardTitle>
              </CardHeader>
              <CardContent className="h-[320px]">
                <ResponsiveBar
                  data={chartData}
                  keys={['sales']}
                  indexBy="name"
                  margin={{ top: 10, right: 30, bottom: 80, left: 60 }}
                  padding={0.3}
                  valueScale={{ type: 'linear' }}
                  indexScale={{ type: 'band', round: true }}
                  colors={{ scheme: 'nivo' }}
                  borderColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
                  axisTop={null}
                  axisRight={null}
                  axisBottom={{
                    tickSize: 5,
                    tickPadding: 5,
                    tickRotation: -45,
                    legend: 'Product',
                    legendPosition: 'middle',
                    legendOffset: 70
                  }}
                  axisLeft={{
                    tickSize: 5,
                    tickPadding: 5,
                    tickRotation: 0,
                    legend: 'Sales Count',
                    legendPosition: 'middle',
                    legendOffset: -50
                  }}
                  labelSkipWidth={12}
                  labelSkipHeight={12}
                  labelTextColor={{ from: 'color', modifiers: [['darker', 1.6]] }}
                  theme={{
                    axis: {
                      ticks: { text: { fill: '#94a3b8' } },
                      legend: { text: { fill: '#94a3b8' } }
                    },
                    grid: { line: { stroke: '#334155' } },
                    tooltip: { container: { color: '#000' } }
                  }}
                />
              </CardContent>
            </Card>
          )}

          {/* Detailed Table */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader>
              <CardTitle>Product Statistics</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left text-slate-400">
                  <thead className="text-xs text-slate-200 uppercase bg-slate-950/50">
                    <tr>
                      <th className="px-6 py-3">Product Name</th>
                      <th className="px-6 py-3">Store</th>
                      <th className="px-6 py-3 text-right">Price</th>
                      <th className="px-6 py-3 text-right">Sold</th>
                      <th className="px-6 py-3 text-center">Rating</th>
                      <th className="px-6 py-3 text-right">Reviews</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products.map((product) => (
                      <tr key={product.id} className="border-b border-slate-800 hover:bg-slate-800/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-white flex items-center gap-2">
                          <div className="truncate max-w-[250px] cursor-help" title={product.name}>
                            {product.name}
                          </div>
                          {product.sourceUrl && (
                            <a href={product.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:text-blue-400">
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                        </td>
                        <td className="px-6 py-4">{product.storeName || '-'}</td>
                        <td className="px-6 py-4 text-right">{formatCurrency(product.price)}</td>
                        <td className="px-6 py-4 text-right">{product.soldCount.toLocaleString()}</td>
                        <td className="px-6 py-4 text-center">
                          <span className={`${product.rating >= 4.5 ? 'text-green-400' : 'text-yellow-400'}`}>
                            {product.rating}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">{product.reviewCount.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default DashboardPage;
