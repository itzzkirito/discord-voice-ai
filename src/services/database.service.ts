import { PrismaClient } from '@prisma/client';
import logger from '../utils/logger.js';

class DatabaseService {
  private prisma: PrismaClient;

  constructor() {
    this.prisma = new PrismaClient({
      log: [
        { level: 'query', emit: 'event' },
        { level: 'error', emit: 'stdout' },
        { level: 'warn', emit: 'stdout' },
      ],
    });

    this.prisma.$on('error' as never, (e: any) => {
      logger.error('Prisma error:', e);
    });
  }

  /**
   * Get or create a user
   */
  async getOrCreateUser(discordId: string, username: string) {
    try {
      const user = await this.prisma.user.upsert({
        where: { discordId },
        update: { username },
        create: {
          discordId,
          username,
        },
      });
      return user;
    } catch (error) {
      logger.error('Error getting or creating user:', error);
      throw error;
    }
  }

  /**
   * Save conversation message
   */
  async saveConversation(userId: string, messages: any[]) {
    try {
      await this.prisma.conversation.create({
        data: {
          userId,
          messages: messages as any,
        },
      });
    } catch (error) {
      logger.error('Error saving conversation:', error);
      throw error;
    }
  }

  /**
   * Create voice session
   */
  async createVoiceSession(userId: string, guildId: string, channelId: string) {
    try {
      return await this.prisma.voiceSession.create({
        data: {
          userId,
          guildId,
          channelId,
        },
      });
    } catch (error) {
      logger.error('Error creating voice session:', error);
      throw error;
    }
  }

  /**
   * End voice session
   */
  async endVoiceSession(sessionId: string) {
    try {
      return await this.prisma.voiceSession.update({
        where: { id: sessionId },
        data: {
          endedAt: new Date(),
        },
      });
    } catch (error) {
      logger.error('Error ending voice session:', error);
      throw error;
    }
  }

  /**
   * Log command usage
   */
  async logCommandUsage(userId: string, guildId: string, command: string) {
    try {
      await this.prisma.commandUsage.create({
        data: {
          userId,
          guildId,
          command,
        },
      });
    } catch (error) {
      logger.error('Error logging command usage:', error);
      // Don't throw - command logging failure shouldn't break the bot
    }
  }

  /**
   * Disconnect from database
   */
  async disconnect() {
    await this.prisma.$disconnect();
  }
}

export const databaseService = new DatabaseService();

