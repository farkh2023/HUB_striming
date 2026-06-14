import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { PrismaClient } from 'db';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;
const prisma = new PrismaClient();

app.use(cors());
app.use(express.json());

// 1. GET /health
app.get('/health', async (req, res) => {
  try {
    // Check DB Connection by querying
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      services: {
        database: 'connected',
      },
    });
  } catch (error) {
    res.status(500).json({
      status: 'error',
      timestamp: new Date().toISOString(),
      services: {
        database: 'disconnected',
      },
      error: error instanceof Error ? error.message : String(error),
    });
  }
});

// 2. GET /channels
app.get('/channels', async (req, res) => {
  try {
    const now = new Date();
    // Fetch active channels with their current active program
    const channels = await prisma.channel.findMany({
      where: { isActive: true },
      include: {
        programs: {
          where: {
            startTime: { lte: now },
            endTime: { gte: now },
          },
          take: 1,
        },
      },
    });

    // Format the channels list
    const formattedChannels = channels.map((channel) => {
      const currentProgram = channel.programs[0] || null;
      return {
        id: channel.id,
        name: channel.name,
        slug: channel.slug,
        isActive: channel.isActive,
        createdAt: channel.createdAt,
        currentProgram,
      };
    });

    res.json(formattedChannels);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch channels',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// 3. GET /channels/:id
app.get('/channels/:id', async (req, res) => {
  try {
    const { id } = req.params;

    // Fetch channel with all its programs
    const channel = await prisma.channel.findUnique({
      where: { id },
      include: {
        programs: {
          orderBy: {
            startTime: 'asc',
          },
        },
      },
    });

    if (!channel) {
      return res.status(404).json({ error: 'Channel not found' });
    }

    res.json(channel);
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch channel details',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// 4. GET /channels/:id/stream
app.get('/channels/:id/stream', async (req, res) => {
  try {
    const { id } = req.params;

    const channel = await prisma.channel.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        streamUrl: true,
        isActive: true,
      },
    });

    if (!channel) {
      return res.status(404).json({ error: 'Channel not found' });
    }

    if (!channel.isActive) {
      return res.status(403).json({ error: 'Channel is currently inactive' });
    }

    // In Step 1.1, we return the raw streamUrl stored in DB
    res.json({
      channelId: channel.id,
      channelName: channel.name,
      streamUrl: channel.streamUrl,
    });
  } catch (error) {
    res.status(500).json({
      error: 'Failed to fetch channel stream',
      details: error instanceof Error ? error.message : String(error),
    });
  }
});

// Start listening
app.listen(port, () => {
  console.log(`🚀 API Server running on port ${port}`);
});
