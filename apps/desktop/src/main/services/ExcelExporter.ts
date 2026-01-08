import ExcelJS from 'exceljs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

export class ExcelExporter {
  static async exportProject(projectId: string, filePath: string): Promise<void> {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      include: {
        products: {
          include: {
            reviews: true
          }
        }
      }
    });

    if (!project) throw new Error('Project not found');

    const workbook = new ExcelJS.Workbook();
    workbook.creator = 'CompetInsight';
    workbook.created = new Date();

    // 1. Summary Sheet
    const summarySheet = workbook.addWorksheet('Summary');
    summarySheet.columns = [
      { header: 'Project Name', key: 'name', width: 30 },
      { header: 'Category', key: 'category', width: 20 },
      { header: 'Total Products', key: 'totalProducts', width: 15 },
      { header: 'Total Revenue (Est)', key: 'revenue', width: 20 },
      { header: 'Avg Price', key: 'avgPrice', width: 15 },
      { header: 'Generated At', key: 'date', width: 20 },
    ];

    const totalProducts = project.products.length;
    const totalRevenue = project.products.reduce((acc, p) => acc + (p.price * p.soldCount), 0);
    const avgPrice = totalProducts > 0 
      ? project.products.reduce((acc, p) => acc + p.price, 0) / totalProducts 
      : 0;

    summarySheet.addRow({
      name: project.name,
      category: project.category,
      totalProducts,
      revenue: totalRevenue,
      avgPrice: avgPrice,
      date: new Date().toLocaleString()
    });

    // 2. Products Sheet
    const productSheet = workbook.addWorksheet('Products');
    productSheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 40 },
      { header: 'Store', key: 'storeName', width: 20 },
      { header: 'Price', key: 'price', width: 15 },
      { header: 'Sold', key: 'soldCount', width: 15 },
      { header: 'Revenue', key: 'revenue', width: 15 },
      { header: 'Rating', key: 'rating', width: 10 },
      { header: 'Review Count', key: 'reviewCount', width: 15 },
      { header: 'URL', key: 'sourceUrl', width: 50 },
    ];

    project.products.forEach(p => {
      productSheet.addRow({
        id: p.id.substring(0, 8),
        name: p.name,
        storeName: p.storeName,
        price: p.price,
        soldCount: p.soldCount,
        revenue: p.price * p.soldCount,
        rating: p.rating,
        reviewCount: p.reviewCount,
        sourceUrl: p.sourceUrl
      });
    });

    // 3. Reviews Sheet
    const reviewSheet = workbook.addWorksheet('Reviews');
    reviewSheet.columns = [
      { header: 'Product Name', key: 'productName', width: 30 },
      { header: 'Reviewer', key: 'reviewer', width: 20 },
      { header: 'Rating', key: 'rating', width: 10 },
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Sentiment', key: 'sentiment', width: 15 },
      { header: 'Confidence', key: 'confidence', width: 15 },
      { header: 'Comment', key: 'comment', width: 100 },
    ];

    project.products.forEach(p => {
      p.reviews.forEach(r => {
        reviewSheet.addRow({
          productName: p.name,
          reviewer: r.reviewer,
          rating: r.rating,
          date: r.date,
          sentiment: r.sentiment || 'Unlabelled',
          confidence: r.confidence ? `${Math.round(r.confidence)}%` : '-',
          comment: r.comment
        });
      });
    });

    await workbook.xlsx.writeFile(filePath);
  }
}
