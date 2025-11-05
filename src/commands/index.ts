import { SlashCommandBuilder, ChatInputCommandInteraction, PermissionFlagsBits } from 'discord.js';
import { databaseService } from '../services/database.service.js';
import { voiceHandler } from '../handlers/voice.handler.js';
import { openAIService } from '../services/openai.service.js';
import logger from '../utils/logger.js';

export interface Command {
  data: SlashCommandBuilder | Omit<SlashCommandBuilder, 'addSubcommand' | 'addSubcommandGroup'>;
  execute: (interaction: ChatInputCommandInteraction) => Promise<void>;
}

export const commands: Command[] = [
  {
    data: new SlashCommandBuilder()
      .setName('join')
      .setDescription('Join the voice channel you are currently in'),
    async execute(interaction) {
      try {
        if (!interaction.guild) {
          await interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
          return;
        }

        const member = interaction.guild.members.cache.get(interaction.user.id);
        if (!member?.voice.channel) {
          await interaction.reply({ content: 'You need to be in a voice channel to use this command.', ephemeral: true });
          return;
        }

        if (voiceHandler.isConnected(interaction.guild.id)) {
          await interaction.reply({ content: 'I am already connected to a voice channel in this server.', ephemeral: true });
          return;
        }

        const channel = member.voice.channel;
        if (!channel || !('join' in channel)) {
          await interaction.reply({ content: 'Invalid voice channel.', ephemeral: true });
          return;
        }

        await voiceHandler.joinChannel(channel, interaction.guild, interaction.user.id);
        await interaction.reply({ content: `Joined ${channel.name}! I'm ready to listen and chat.`, ephemeral: true });
        await databaseService.logCommandUsage(interaction.user.id, interaction.guild.id, 'join');
      } catch (error) {
        logger.error('Error executing join command:', error);
        const errorMessage = error instanceof Error ? error.message : 'An error occurred while joining the voice channel.';
        await interaction.reply({ content: errorMessage, ephemeral: true });
      }
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('leave')
      .setDescription('Leave the current voice channel'),
    async execute(interaction) {
      try {
        if (!interaction.guild) {
          await interaction.reply({ content: 'This command can only be used in a server.', ephemeral: true });
          return;
        }

        if (!voiceHandler.isConnected(interaction.guild.id)) {
          await interaction.reply({ content: 'I am not connected to any voice channel.', ephemeral: true });
          return;
        }

        await voiceHandler.leaveChannel(interaction.guild.id);
        await interaction.reply({ content: 'Left the voice channel.', ephemeral: true });
        await databaseService.logCommandUsage(interaction.user.id, interaction.guild.id, 'leave');
      } catch (error) {
        logger.error('Error executing leave command:', error);
        const errorMessage = error instanceof Error ? error.message : 'An error occurred while leaving the voice channel.';
        await interaction.reply({ content: errorMessage, ephemeral: true });
      }
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('clear')
      .setDescription('Clear conversation history'),
    async execute(interaction) {
      try {
        openAIService.clearHistory(interaction.user.id);
        await interaction.reply({ content: 'Conversation history cleared.', ephemeral: true });
        if (interaction.guild) {
          await databaseService.logCommandUsage(interaction.user.id, interaction.guild.id, 'clear');
        }
      } catch (error) {
        logger.error('Error executing clear command:', error);
        await interaction.reply({ content: 'An error occurred while clearing history.', ephemeral: true });
      }
    },
  },
  {
    data: new SlashCommandBuilder()
      .setName('ping')
      .setDescription('Check if the bot is responding'),
    async execute(interaction) {
      try {
        await interaction.reply({ content: 'Pong! 🏓', ephemeral: true });
        if (interaction.guild) {
          await databaseService.logCommandUsage(interaction.user.id, interaction.guild.id, 'ping');
        }
      } catch (error) {
        logger.error('Error executing ping command:', error);
        await interaction.reply({ content: 'An error occurred.', ephemeral: true });
      }
    },
  },
];

