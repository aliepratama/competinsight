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

    // --- AGGREGATION LOGIC ---
    let totalReviews = 0;
    let totalPositive = 0;
    let totalNegative = 0;
    let totalNeutral = 0;
    let totalUnlabelled = 0;

    project.products.forEach(p => {
        p.reviews.forEach(r => {
            totalReviews++;
            if (r.sentiment === 'Positif') totalPositive++;
            else if (r.sentiment === 'Negatif') totalNegative++;
            else if (r.sentiment === 'Netral') totalNeutral++;
            else totalUnlabelled++;
        });
    });

    const totalLabeled = totalPositive + totalNegative + totalNeutral || 1;
    const sentimentScore = Math.round(((totalPositive - totalNegative) / totalLabeled) * 100);


    // 1. Summary Sheet (Enhanced)
    const summarySheet = workbook.addWorksheet('Overview & Insights');
    summarySheet.columns = [
      { header: 'Metric', key: 'metric', width: 25 },
      { header: 'Value', key: 'value', width: 20 },
      { header: 'Description', key: 'desc', width: 40 },
    ];

    const totalProducts = project.products.length;
    const totalRevenue = project.products.reduce((acc, p) => acc + (p.price * p.soldCount), 0);
    const avgPrice = totalProducts > 0 
      ? project.products.reduce((acc, p) => acc + p.price, 0) / totalProducts 
      : 0;

    const summaryData = [
        { metric: 'Project Name', value: project.name, desc: 'Project Title' },
        { metric: 'Category', value: project.category, desc: '' },
        { metric: 'Export Date', value: new Date().toLocaleDateString(), desc: '' },
        { metric: '', value: '', desc: '' },
        { metric: 'Total Products', value: totalProducts, desc: 'Number of tracked products' },
        { metric: 'Total Reviews', value: totalReviews, desc: 'Total reviews collected' },
        { metric: 'Estimated Revenue', value: totalRevenue.toLocaleString('id-ID', { style: 'currency', currency: 'IDR' }), desc: 'Price * Sold Count' },
        { metric: '', value: '', desc: '' },
        { metric: 'Sentiment Score', value: sentimentScore > 0 ? `+${sentimentScore}` : sentimentScore, desc: 'Net Sentiment (Pos - Neg) %' },
        { metric: 'Total Positive', value: totalPositive, desc: 'Reviews with Positive sentiment' },
        { metric: 'Total Negative', value: totalNegative, desc: 'Reviews with Negative sentiment' },
        { metric: 'Total Neutral', value: totalNeutral, desc: 'Reviews with Neutral sentiment' },
        { metric: 'Unlabelled', value: totalUnlabelled, desc: 'Reviews waiting for analysis' },
    ];

    summaryData.forEach(row => summarySheet.addRow(row));

    // Style the summary
    summarySheet.getRow(1).font = { bold: true };
    summarySheet.getRow(4).height = 5; // Spacer
    summarySheet.getRow(8).height = 5; // Spacer
    summarySheet.getRow(9).font = { bold: true, color: { argb: sentimentScore >= 0 ? 'FF008800' : 'FFFF0000' } };


    // 2. Products Sheet (Enhanced with Sentiment Breakdown)
    const productSheet = workbook.addWorksheet('Product Performance');
    productSheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 40 },
      { header: 'Store', key: 'storeName', width: 20 },
      { header: 'Price', key: 'price', width: 15 },
      { header: 'Sold', key: 'soldCount', width: 15 },
      { header: 'Revenue', key: 'revenue', width: 15 },
      { header: 'Rating', key: 'rating', width: 10 },
      { header: 'Review Count', key: 'reviewCount', width: 15 },
      { header: 'Positive', key: 'pos', width: 10 },
      { header: 'Negative', key: 'neg', width: 10 },
      { header: 'Neutral', key: 'neu', width: 10 },
      { header: 'Score', key: 'score', width: 10 },
      { header: 'URL', key: 'sourceUrl', width: 50 },
    ];

    project.products.forEach(p => {
      let pPos = 0, pNeg = 0, pNeu = 0;
      p.reviews.forEach(r => {
          if (r.sentiment === 'Positif') pPos++;
          if (r.sentiment === 'Negatif') pNeg++;
          if (r.sentiment === 'Netral') pNeu++;
      });
      const pTotal = pPos + pNeg + pNeu || 1;
      const pScore = Math.round(((pPos - pNeg) / pTotal) * 100);

      productSheet.addRow({
        id: p.id.substring(0, 8),
        name: p.name,
        storeName: p.storeName,
        price: p.price,
        soldCount: p.soldCount,
        revenue: p.price * p.soldCount,
        rating: p.rating,
        reviewCount: p.reviewCount,
        pos: pPos,
        neg: pNeg,
        neu: pNeu,
        score: pScore,
        sourceUrl: p.sourceUrl
      });
    });
    productSheet.getRow(1).font = { bold: true };


    // 3. Reviews Sheet
    const reviewSheet = workbook.addWorksheet('All Reviews');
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
    reviewSheet.getRow(1).font = { bold: true };

    await workbook.xlsx.writeFile(filePath);
  }
}
