import { Client, GatewayIntentBits, Collection, Events, REST, Routes } from 'discord.js';
import { config } from './config/env.js';
import { commands } from './commands/index.js';
import { voiceHandler } from './handlers/voice.handler.js';
import { databaseService } from './services/database.service.js';
import logger from './utils/logger.js';
import type { Command } from './commands/index.js';

class DiscordVoiceBot {
  private client: Client;
  private commands: Collection<string, Command> = new Collection();

  constructor() {
    this.client = new Client({
      intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.MessageContent,
      ],
    });

    this.setupCommands();
    this.setupEventHandlers();
  }

  private setupCommands() {
    for (const command of commands) {
      this.commands.set(command.data.name, command);
      logger.info(`Registered command: ${command.data.name}`);
    }
  }

  private setupEventHandlers() {
    // Ready event
    this.client.once(Events.ClientReady, async (readyClient) => {
      logger.info(`Bot is ready! Logged in as ${readyClient.user.tag}`);
      await this.registerSlashCommands();
    });

    // Interaction (slash commands) handler
    this.client.on(Events.InteractionCreate, async (interaction) => {
      if (!interaction.isChatInputCommand()) return;

      const command = this.commands.get(interaction.commandName);

      if (!command) {
        logger.warn(`Unknown command: ${interaction.commandName}`);
        return;
      }

      try {
        await command.execute(interaction);
      } catch (error) {
        logger.error(`Error executing command ${interaction.commandName}:`, error);
        const content = 'There was an error while executing this command!';
        if (interaction.replied || interaction.deferred) {
          await interaction.followUp({ content, ephemeral: true });
        } else {
          await interaction.reply({ content, ephemeral: true });
        }
      }
    });

    // Voice state updates (for detecting when users join/leave voice channels)
    this.client.on(Events.VoiceStateUpdate, async (oldState, newState) => {
      try {
        // Handle voice state changes if needed
        // This can be used to detect when users are speaking
        if (newState.channel && newState.member?.id === this.client.user?.id) {
          logger.info(`Bot joined voice channel: ${newState.channel.id}`);
        }
      } catch (error) {
        logger.error('Error handling voice state update:', error);
      }
    });

    // Error handling
    this.client.on(Events.Error, (error) => {
      logger.error('Discord client error:', error);
    });

    // Warning handling
    this.client.on(Events.Warn, (warning) => {
      logger.warn('Discord client warning:', warning);
    });
  }

  private async registerSlashCommands() {
    try {
      const rest = new REST().setToken(config.discord.token);

      logger.info('Started refreshing application (/) commands.');

      const commandData = commands.map((command) => command.data.toJSON());

      await rest.put(Routes.applicationCommands(config.discord.clientId), {
        body: commandData,
      });

      logger.info('Successfully reloaded application (/) commands.');
    } catch (error) {
      logger.error('Error registering slash commands:', error);
    }
  }

  public async start() {
    try {
      logger.info('Starting Discord Voice AI Bot...');
      await this.client.login(config.discord.token);
    } catch (error) {
      logger.error('Failed to start bot:', error);
      process.exit(1);
    }
  }

  public async stop() {
    try {
      logger.info('Stopping Discord Voice AI Bot...');
      await databaseService.disconnect();
      this.client.destroy();
    } catch (error) {
      logger.error('Error stopping bot:', error);
    }
  }
}

// Create and start the bot
const bot = new DiscordVoiceBot();

// Handle graceful shutdown
process.on('SIGINT', async () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  await bot.stop();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  await bot.stop();
  process.exit(0);
});

// Handle unhandled errors
process.on('unhandledRejection', (error) => {
  logger.error('Unhandled promise rejection:', error);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught exception:', error);
  process.exit(1);
});

// Start the bot
bot.start().catch((error) => {
  logger.error('Failed to start bot:', error);
  process.exit(1);
});

