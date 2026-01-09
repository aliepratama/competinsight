import { PrismaClient } from '@prisma/client';
import fs from 'fs';

const prisma = new PrismaClient();

export class CsvExporter {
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

    // Headers
    const headers = [
      'Product Name',
      'Category',
      'Store Name',
      'Product Price',
      'Product Rating',
      'Review Date',
      'Reviewer',
      'Review Rating',
      'Sentiment',
      'Confidence',
      'Comment'
    ].join(',');

    const rows: string[] = [headers];

    project.products.forEach(p => {
      p.reviews.forEach(r => {
        // Escape fields for CSV spec (double quotes for fields with commas/quotes)
        const escape = (text: any) => {
            if (text === null || text === undefined) return '';
            const str = String(text);
            if (str.includes(',') || str.includes('"') || str.includes('\n')) {
                return `"${str.replace(/"/g, '""')}"`;
            }
            return str;
        };

        const row = [
          escape(p.name),
          escape(project.category),
          escape(p.storeName),
          escape(p.price),
          escape(p.rating),
          escape(r.date),
          escape(r.reviewer),
          escape(r.rating),
          escape(r.sentiment || 'Unlabelled'),
          escape(r.confidence ? `${Math.round(r.confidence)}%` : '-'),
          escape(r.comment)
        ].join(',');

        rows.push(row);
      });
    });

    // BOM for Excel compatibility with UTF-8
    const csvContent = '\uFEFF' + rows.join('\n');
    
    await fs.promises.writeFile(filePath, csvContent, 'utf8');
  }
}
