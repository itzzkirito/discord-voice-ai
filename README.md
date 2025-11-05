# Discord Voice AI Assistant

A professional Discord bot featuring voice-to-text, text-to-speech, and AI-powered conversation capabilities. Built with Discord.js, Whisper API, ElevenLabs API, and OpenAI API.

## Features

- 🎤 **Voice-to-Text**: Real-time speech recognition using OpenAI's Whisper API
- 🔊 **Text-to-Speech**: Natural voice synthesis using ElevenLabs API
- 🤖 **AI Conversations**: Intelligent responses powered by OpenAI GPT-4
- 🎯 **Command Recognition**: Voice-activated commands for bot control
- 💾 **Database Integration**: Persistent data storage using Prisma and SQLite
- 📝 **Comprehensive Logging**: Winston-based logging system
- ⚡ **Error Handling**: Robust error handling and recovery mechanisms

## Prerequisites

- Node.js 18.0.0 or higher (File API support required)
- npm or yarn
- Discord Bot Token
- OpenAI API Key
- ElevenLabs API Key
- Discord Application (with Bot scope)
- FFmpeg (for audio processing - usually comes with @discordjs/opus)

## Installation

1. **Clone the repository**
   ```bash
   git clone <repository-url>
   cd discord-voice-ai
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Set up environment variables**
   Create a `.env` file in the root directory:
   ```env
   DISCORD_TOKEN=your_discord_bot_token_here
   DISCORD_CLIENT_ID=your_discord_client_id_here
   OPENAI_API_KEY=your_openai_api_key_here
   ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
   ELEVENLABS_VOICE_ID=your_elevenlabs_voice_id_here
   DATABASE_URL="file:./data.db"
   PREFIX=!
   LOG_LEVEL=info
   ```

4. **Set up Prisma database**
   ```bash
   npm run prisma:generate
   npm run prisma:migrate
   ```

5. **Create logs directory**
   ```bash
   mkdir logs
   ```

6. **Verify Node.js version**
   ```bash
   node --version  # Should be 18.0.0 or higher
   ```

## Getting API Keys

### Discord Bot Token
1. Go to [Discord Developer Portal](https://discord.com/developers/applications)
2. Create a new application
3. Go to "Bot" section and create a bot
4. Copy the bot token
5. Enable "Message Content Intent" and "Server Members Intent" in Privileged Gateway Intents
6. Copy the Application ID (Client ID)

### OpenAI API Key
1. Go to [OpenAI Platform](https://platform.openai.com/)
2. Sign up or log in
3. Navigate to API Keys section
4. Create a new API key
5. Copy the key (starts with `sk-`)

### ElevenLabs API Key & Voice ID
1. Go to [ElevenLabs](https://elevenlabs.io/)
2. Sign up or log in
3. Navigate to your profile settings
4. Copy your API key
5. Go to Voice Library to select a voice and copy its Voice ID

## Running the Bot

### Development Mode
```bash
npm run dev
```

### Production Mode
```bash
npm run build
npm start
```

## Commands

### Slash Commands

- `/join` - Join the voice channel you are currently in
- `/leave` - Leave the current voice channel
- `/clear` - Clear conversation history
- `/ping` - Check if the bot is responding

### Voice Commands

The bot recognizes these voice commands during conversations:

- **"clear"** or **"reset"** - Clear conversation history
- **"stop"** or **"end"** - Stop and disconnect from voice channel
- **"help"** - Get information about available commands
- **"pause"** - Pause the current interaction

## Usage

1. **Invite the bot to your server**
   - Use the OAuth2 URL generator in Discord Developer Portal
   - Required scopes: `bot`, `applications.commands`
   - Required permissions: `Connect`, `Speak`, `Use Voice Activity`

2. **Join a voice channel** in your Discord server

3. **Use the `/join` command** to have the bot join your voice channel

4. **Start speaking** - The bot will:
   - Listen to your voice
   - Transcribe it to text using Whisper
   - Process it with AI (or recognize commands)
   - Respond with synthesized speech

5. **Use `/leave`** when done, or say **"stop"** in voice chat

## Project Structure

```
discord-voice-ai/
├── src/
│   ├── config/          # Configuration files
│   │   └── env.ts       # Environment variable validation
│   ├── commands/        # Slash commands
│   │   └── index.ts     # Command definitions
│   ├── handlers/        # Event handlers
│   │   └── voice.handler.ts  # Voice connection management
│   ├── services/        # External service integrations
│   │   ├── openai.service.ts      # OpenAI & Whisper integration
│   │   ├── elevenlabs.service.ts  # ElevenLabs TTS integration
│   │   └── database.service.ts    # Prisma database operations
│   ├── utils/           # Utility functions
│   │   └── logger.ts    # Winston logger setup
│   └── index.ts         # Main bot entry point
├── prisma/
│   └── schema.prisma    # Database schema
├── logs/                # Log files (created at runtime)
├── .env                 # Environment variables (not in repo)
├── package.json
├── tsconfig.json
└── README.md
```

## Database Schema

The bot uses Prisma with SQLite to store:

- **Users**: Discord user information
- **Conversations**: Chat history and context
- **VoiceSessions**: Active voice session tracking
- **CommandUsage**: Command execution logs

## Troubleshooting

### Bot doesn't join voice channel
- Ensure the bot has `Connect` and `Speak` permissions
- Check that you're in a voice channel before using `/join`
- Verify the bot token is correct

### Voice transcription not working
- Check OpenAI API key is valid and has credits
- Ensure audio format is supported (OGG Opus)
- Check network connectivity

### TTS not working
- Verify ElevenLabs API key and Voice ID
- Check API quota/credits
- Ensure audio buffer is properly formatted

### Database errors
- Run `npm run prisma:generate` to regenerate Prisma client
- Run `npm run prisma:migrate` to apply migrations
- Check `DATABASE_URL` in `.env`

## Development

### Prisma Commands
```bash
npm run prisma:generate  # Generate Prisma Client
npm run prisma:migrate   # Create and apply migrations
npm run prisma:studio    # Open Prisma Studio (database GUI)
```

### TypeScript
The project uses TypeScript with strict mode enabled. Build output goes to `dist/` directory.

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For issues, questions, or contributions, please open an issue on the repository.

## Acknowledgments

- [Discord.js](https://discord.js.org/) - Discord API wrapper
- [OpenAI](https://openai.com/) - Whisper and GPT-4 APIs
- [ElevenLabs](https://elevenlabs.io/) - Text-to-speech API
- [Prisma](https://www.prisma.io/) - Database ORM

