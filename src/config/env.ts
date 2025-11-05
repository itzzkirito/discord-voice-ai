import dotenv from 'dotenv';

dotenv.config();

interface Config {
  discord: {
    token: string;
    clientId: string;
  };
  openai: {
    apiKey: string;
  };
  elevenlabs: {
    apiKey: string;
    voiceId: string;
  };
  database: {
    url: string;
  };
  bot: {
    prefix: string;
    logLevel: string;
  };
}

function validateEnv(): Config {
  const required = {
    DISCORD_TOKEN: process.env.DISCORD_TOKEN,
    DISCORD_CLIENT_ID: process.env.DISCORD_CLIENT_ID,
    OPENAI_API_KEY: process.env.OPENAI_API_KEY,
    ELEVENLABS_API_KEY: process.env.ELEVENLABS_API_KEY,
    ELEVENLABS_VOICE_ID: process.env.ELEVENLABS_VOICE_ID,
    DATABASE_URL: process.env.DATABASE_URL,
  };

  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }

  return {
    discord: {
      token: process.env.DISCORD_TOKEN!,
      clientId: process.env.DISCORD_CLIENT_ID!,
    },
    openai: {
      apiKey: process.env.OPENAI_API_KEY!,
    },
    elevenlabs: {
      apiKey: process.env.ELEVENLABS_API_KEY!,
      voiceId: process.env.ELEVENLABS_VOICE_ID!,
    },
    database: {
      url: process.env.DATABASE_URL!,
    },
    bot: {
      prefix: process.env.PREFIX || '!',
      logLevel: process.env.LOG_LEVEL || 'info',
    },
  };
}

export const config = validateEnv();

