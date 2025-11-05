import {
  VoiceConnectionStatus,
  createAudioPlayer,
  createAudioResource,
  joinVoiceChannel,
  AudioPlayerStatus,
  VoiceConnection,
  AudioPlayer,
  getVoiceConnection,
  EndBehaviorType,
  createListeningStream,
} from '@discordjs/voice';
import {
  Guild,
  VoiceChannel,
  TextChannel,
  User,
  GatewayVoiceState,
} from 'discord.js';
import { Readable } from 'stream';
import { openAIService } from '../services/openai.service.js';
import { elevenLabsService } from '../services/elevenlabs.service.js';
import { databaseService } from '../services/database.service.js';
import logger from '../utils/logger.js';

interface VoiceSession {
  connection: VoiceConnection;
  player: AudioPlayer;
  guildId: string;
  channelId: string;
  userId: string;
  isRecording: boolean;
  audioBuffers: Buffer[];
}

class VoiceHandler {
  private sessions: Map<string, VoiceSession> = new Map();
  private readonly SILENCE_THRESHOLD = 1000; // milliseconds of silence before processing
  private readonly MAX_AUDIO_LENGTH = 30000; // 30 seconds max audio length

  /**
   * Join a voice channel
   */
  async joinChannel(
    channel: VoiceChannel,
    guild: Guild,
    userId: string
  ): Promise<void> {
    try {
      const existingConnection = getVoiceConnection(guild.id);
      if (existingConnection) {
        logger.info(`Already connected to voice channel in guild ${guild.id}`);
        return;
      }

      const connection = joinVoiceChannel({
        channelId: channel.id,
        guildId: guild.id,
        adapterCreator: guild.voiceAdapterCreator,
        selfDeaf: false, // Bot must not be deafened to receive audio
        selfMute: false, // Bot must not be muted
      });

      const player = createAudioPlayer();

      connection.subscribe(player);

      connection.on(VoiceConnectionStatus.Ready, () => {
        logger.info(`Connected to voice channel ${channel.id} in guild ${guild.id}`);
        this.setupVoiceReceiver(connection, guild.id);
      });

      connection.on(VoiceConnectionStatus.Disconnected, () => {
        logger.info(`Disconnected from voice channel in guild ${guild.id}`);
        this.sessions.delete(guild.id);
      });

      const session: VoiceSession = {
        connection,
        player,
        guildId: guild.id,
        channelId: channel.id,
        userId,
        isRecording: false,
        audioBuffers: [],
      };

      this.sessions.set(guild.id, session);

      // Create voice session in database
      const user = await databaseService.getOrCreateUser(
        userId,
        'Unknown'
      );
      await databaseService.createVoiceSession(
        user.id,
        guild.id,
        channel.id
      );
    } catch (error) {
      logger.error('Error joining voice channel:', error);
      throw error;
    }
  }

  /**
   * Leave a voice channel
   */
  async leaveChannel(guildId: string): Promise<void> {
    try {
      const session = this.sessions.get(guildId);
      if (session) {
        session.connection.destroy();
        this.sessions.delete(guildId);
        logger.info(`Left voice channel in guild ${guildId}`);
      } else {
        const connection = getVoiceConnection(guildId);
        if (connection) {
          connection.destroy();
        }
      }
    } catch (error) {
      logger.error('Error leaving voice channel:', error);
      throw error;
    }
  }

  /**
   * Play audio in voice channel
   */
  async playAudio(guildId: string, audioBuffer: Buffer): Promise<void> {
    try {
      const session = this.sessions.get(guildId);
      if (!session) {
        throw new Error('No active voice session');
      }

      const stream = Readable.from(audioBuffer);
      const resource = createAudioResource(stream, {
        inputType: 'mp3',
      });

      session.player.play(resource);

      return new Promise((resolve, reject) => {
        session.player.once(AudioPlayerStatus.Idle, () => {
          resolve();
        });

        session.player.once('error', (error) => {
          logger.error('Audio player error:', error);
          reject(error);
        });
      });
    } catch (error) {
      logger.error('Error playing audio:', error);
      throw error;
    }
  }

  /**
   * Process voice input and generate AI response
   */
  async processVoiceInput(
    guildId: string,
    audioBuffer: Buffer,
    userId: string
  ): Promise<void> {
    try {
      const session = this.sessions.get(guildId);
      if (!session) {
        throw new Error('No active voice session');
      }

      // Transcribe audio to text
      logger.info(`Transcribing audio for user ${userId}`);
      const transcribedText = await openAIService.transcribeAudio(
        audioBuffer,
        userId
      );

      if (!transcribedText || transcribedText.trim().length === 0) {
        logger.warn('Empty transcription received');
        return;
      }

      logger.info(`Transcription: ${transcribedText}`);

      // Check if it's a command
      const command = this.recognizeCommand(transcribedText);
      if (command) {
        await this.handleCommand(command, guildId, userId);
        return;
      }

      // Get AI response
      const systemPrompt = `You are a helpful AI assistant in a Discord voice channel. 
      Keep your responses concise and conversational, suitable for voice communication.
      Be friendly, helpful, and engaging.`;

      const aiResponse = await openAIService.getChatResponse(
        userId,
        transcribedText,
        systemPrompt
      );

      logger.info(`AI Response: ${aiResponse}`);

      // Convert response to speech
      const audioResponse = await elevenLabsService.textToSpeech(aiResponse);

      // Play the response
      await this.playAudio(guildId, audioResponse);
    } catch (error) {
      logger.error('Error processing voice input:', error);
      // Optionally send an error message as audio
      try {
        const errorAudio = await elevenLabsService.textToSpeech(
          'Sorry, I encountered an error processing your request.'
        );
        await this.playAudio(guildId, errorAudio);
      } catch (err) {
        logger.error('Error playing error message:', err);
      }
    }
  }

  /**
   * Recognize commands from transcribed text
   */
  private recognizeCommand(text: string): string | null {
    const normalizedText = text.toLowerCase().trim();

    const commandPatterns: Record<string, string[]> = {
      clear: ['clear', 'reset', 'forget', 'start over'],
      stop: ['stop', 'end', 'cancel', 'quit'],
      help: ['help', 'what can you do', 'commands'],
      pause: ['pause', 'wait', 'hold on'],
    };

    for (const [command, patterns] of Object.entries(commandPatterns)) {
      if (patterns.some((pattern) => normalizedText.includes(pattern))) {
        return command;
      }
    }

    return null;
  }

  /**
   * Handle recognized commands
   */
  private async handleCommand(
    command: string,
    guildId: string,
    userId: string
  ): Promise<void> {
    try {
      switch (command) {
        case 'clear':
          openAIService.clearHistory(userId);
          const clearAudio = await elevenLabsService.textToSpeech(
            'Conversation history cleared.'
          );
          await this.playAudio(guildId, clearAudio);
          break;

        case 'stop':
          const stopAudio = await elevenLabsService.textToSpeech(
            'Stopping. Goodbye!'
          );
          await this.playAudio(guildId, stopAudio);
          await this.leaveChannel(guildId);
          break;

        case 'help':
          const helpText =
            'I can answer questions, have conversations, and respond to voice commands. Say "clear" to reset our conversation, or "stop" to disconnect.';
          const helpAudio = await elevenLabsService.textToSpeech(helpText);
          await this.playAudio(guildId, helpAudio);
          break;

        case 'pause':
          const pauseAudio = await elevenLabsService.textToSpeech(
            'Pausing. I will wait for your next message.'
          );
          await this.playAudio(guildId, pauseAudio);
          break;

        default:
          logger.warn(`Unknown command: ${command}`);
      }
    } catch (error) {
      logger.error('Error handling command:', error);
    }
  }

  /**
   * Check if bot is connected to a voice channel
   */
  isConnected(guildId: string): boolean {
    return this.sessions.has(guildId) || getVoiceConnection(guildId) !== null;
  }

  /**
   * Get active session
   */
  getSession(guildId: string): VoiceSession | undefined {
    return this.sessions.get(guildId);
  }

  /**
   * Setup voice receiver to listen to users speaking
   */
  private setupVoiceReceiver(connection: VoiceConnection, guildId: string): void {
    try {
      const receiver = connection.receiver;

      receiver.speaking.on('start', (userId) => {
        logger.info(`User ${userId} started speaking in guild ${guildId}`);
        const session = this.sessions.get(guildId);
        if (!session) return;

        session.isRecording = true;
        session.audioBuffers = [];

        const audioStream = createListeningStream(connection, userId, {
          end: {
            behavior: EndBehaviorType.AfterSilence,
            duration: this.SILENCE_THRESHOLD,
          },
        });

        audioStream.on('data', (chunk: Buffer) => {
          if (session.audioBuffers.length * 20 < this.MAX_AUDIO_LENGTH) {
            session.audioBuffers.push(chunk);
          }
        });

        audioStream.on('end', async () => {
          logger.info(`User ${userId} stopped speaking in guild ${guildId}`);
          session.isRecording = false;

          if (session.audioBuffers.length > 0) {
            const audioBuffer = Buffer.concat(session.audioBuffers);
            // Process the audio in the background
            this.processVoiceInput(guildId, audioBuffer, userId).catch((error) => {
              logger.error('Error processing voice input:', error);
            });
          }

          session.audioBuffers = [];
        });

        audioStream.on('error', (error) => {
          logger.error('Audio stream error:', error);
          session.isRecording = false;
          session.audioBuffers = [];
        });
      });
    } catch (error) {
      logger.error('Error setting up voice receiver:', error);
    }
  }
}

export const voiceHandler = new VoiceHandler();

