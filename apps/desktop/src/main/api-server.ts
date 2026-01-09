import Fastify, { FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import bearerAuth from '@fastify/bearer-auth';
import { PrismaClient } from '@prisma/client';
import { randomBytes } from 'crypto';
import { SyncPayload, APP_CONSTANTS } from '@competinsight/shared';


const prisma = new PrismaClient();
let server: FastifyInstance;
let apiKey: string;

// Generate or retrieve API key
async function getOrCreateApiKey(): Promise<string> {
  let settings = await prisma.setting.findFirst();
  
  if (!settings) {
    apiKey = randomBytes(32).toString('hex');
    settings = await prisma.setting.create({
      data: {
        apiKey,
        maxReviews: 100,
        reviewDelay: 1500,
        autoAnalyzeNLP: true,
      },
    });
  } else {
    apiKey = settings.apiKey;
  }
  
  return apiKey;
}

export async function startApiServer(): Promise<void> {
  server = Fastify({ logger: true });

  // Register plugins
  await server.register(cors, {
    origin: true, // Allow all origins for local development
  });

  await server.register(helmet);

  // Get or create API key
  const key = await getOrCreateApiKey();



  // Custom Bearer Auth Middleware
  server.addHook('onRequest', async (request, reply) => {
    // Skip auth for health check
    if (request.url === '/api/health') return;

    const authHeader = request.headers.authorization;
    if (!authHeader) {
      return reply.status(401).send({ error: 'Missing Authorization header' });
    }

    const token = authHeader.split(' ')[1];
    if (token !== apiKey) {
      return reply.status(401).send({ error: 'Invalid API key' });
    }
  });

  // Health check endpoint (no auth required)
  server.get('/api/health', async () => {
    return { status: 'ok', version: '1.0.0' };
  });

  // Get Projects endpoint (for Extension dropdown)
  server.get('/api/projects', async (request, reply) => {
    try {
      const projects = await prisma.project.findMany({
        select: { id: true, name: true },
        orderBy: { updatedAt: 'desc' }
      });
      return { success: true, projects };
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'Failed to fetch projects' });
    }
  });

  // Sync endpoint - receives data from Chrome extension
  server.post<{
    Body: SyncPayload;
  }>('/api/sync', async (request, reply) => {
    const { projectId, products } = request.body;

    try {
      // Verify project exists
      const project = await prisma.project.findUnique({
        where: { id: projectId },
      });

      if (!project) {
        return reply.status(404).send({ error: 'Project not found' });
      }

      // Insert products and reviews
      for (const productData of products) {
        // Separate reviews to handle relation
        const { reviews: reviewsData, ...productInfo } = productData;

        // Create product
        const product = await prisma.product.create({
          data: {
            ...productInfo,
            projectId,
          },
        });

        // Insert reviews if provided
        if (reviewsData && reviewsData.length > 0) {
          await prisma.review.createMany({
            data: reviewsData.map((review) => {
              // Parse date safely
              let validDate = new Date();
              try {
                  const parsedDate = new Date(review.date);
                  if (!isNaN(parsedDate.getTime())) {
                      validDate = parsedDate;
                  } else {
                      console.warn(`[API] Invalid date received: ${review.date}, using current date.`);
                  }
              } catch (e) {
                  console.error(`[API] Date parsing error for ${review.date}:`, e);
              }
              
              return {
                reviewer: review.reviewer,
                rating: review.rating,
                date: validDate,
                comment: review.comment,
                helpful: review.helpful,
                sentiment: review.sentiment,
                productId: product.id,
              };
            }),
          });
        }
      }

      return {
        success: true,
        count: products.length,
      };
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'Failed to sync data' });
    }
  });

  // Start server
  try {
    await server.listen({ port: APP_CONSTANTS.API_PORT, host: '127.0.0.1' });
    console.log(`Fastify API server running on ${APP_CONSTANTS.API_BASE_URL}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
}

export function getApiKey(): string {
  return apiKey;
}

export async function regenerateApiKey(): Promise<string> {
  const newKey = randomBytes(32).toString('hex');
  
  await prisma.setting.updateMany({
    data: { apiKey: newKey },
  });
  
  apiKey = newKey;
  return newKey;
}
