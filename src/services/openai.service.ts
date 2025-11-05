import OpenAI from 'openai';
import { config } from '../config/env.js';
import logger from '../utils/logger.js';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';

class OpenAIService {
  private client: OpenAI;
  private conversationHistory: Map<string, ChatCompletionMessageParam[]> = new Map();

  constructor() {
    this.client = new OpenAI({
      apiKey: config.openai.apiKey,
    });
  }

  /**
   * Transcribe audio to text using Whisper API
   * Note: Discord sends Opus audio, which Whisper accepts in webm format
   */
  async transcribeAudio(audioBuffer: Buffer, userId: string): Promise<string> {
    try {
      // Discord voice streams are Opus format, which Whisper accepts
      // We'll use webm format as it's compatible with Opus
      const file = new File([audioBuffer], `audio-${userId}-${Date.now()}.webm`, {
        type: 'audio/webm',
      });

      const transcription = await this.client.audio.transcriptions.create({
        file: file,
        model: 'whisper-1',
        language: 'en',
      });

      logger.info(`Transcription completed for user ${userId}`);
      return transcription.text;
    } catch (error) {
      logger.error('Error transcribing audio:', error);
      // If webm fails, try with ogg format as fallback
      try {
        const file = new File([audioBuffer], `audio-${userId}-${Date.now()}.ogg`, {
          type: 'audio/ogg',
        });

        const transcription = await this.client.audio.transcriptions.create({
          file: file,
          model: 'whisper-1',
          language: 'en',
        });

        logger.info(`Transcription completed for user ${userId} (fallback format)`);
        return transcription.text;
      } catch (fallbackError) {
        logger.error('Error transcribing audio with fallback format:', fallbackError);
        throw new Error('Failed to transcribe audio');
      }
    }
  }

  /**
   * Get AI response based on conversation context
   */
  async getChatResponse(
    userId: string,
    message: string,
    systemPrompt?: string
  ): Promise<string> {
    try {
      const history = this.conversationHistory.get(userId) || [];

      // Add system prompt if provided and not already in history
      if (systemPrompt && history.length === 0) {
        history.push({
          role: 'system',
          content: systemPrompt,
        });
      }

      // Add user message
      history.push({
        role: 'user',
        content: message,
      });

      // Keep only last 20 messages to avoid token limit
      const recentHistory = history.slice(-20);

      const completion = await this.client.chat.completions.create({
        model: 'gpt-4',
        messages: recentHistory,
        temperature: 0.7,
        max_tokens: 500,
      });

      const assistantMessage = completion.choices[0]?.message?.content || 'Sorry, I could not generate a response.';

      // Add assistant response to history
      recentHistory.push({
        role: 'assistant',
        content: assistantMessage,
      });

      // Update conversation history
      this.conversationHistory.set(userId, recentHistory);

      logger.info(`AI response generated for user ${userId}`);
      return assistantMessage;
    } catch (error) {
      logger.error('Error getting AI response:', error);
      throw new Error('Failed to generate AI response');
    }
  }

  /**
   * Clear conversation history for a user
   */
  clearHistory(userId: string): void {
    this.conversationHistory.delete(userId);
    logger.info(`Conversation history cleared for user ${userId}`);
  }

  /**
   * Get conversation history for a user
   */
  getHistory(userId: string): ChatCompletionMessageParam[] {
    return this.conversationHistory.get(userId) || [];
  }
}

export const openAIService = new OpenAIService();

