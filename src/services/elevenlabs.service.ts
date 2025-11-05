import axios from 'axios';
import FormData from 'form-data';
import { config } from '../config/env.js';
import logger from '../utils/logger.js';

class ElevenLabsService {
  private apiKey: string;
  private voiceId: string;
  private baseUrl = 'https://api.elevenlabs.io/v1';

  constructor() {
    this.apiKey = config.elevenlabs.apiKey;
    this.voiceId = config.elevenlabs.voiceId;
  }

  /**
   * Convert text to speech using ElevenLabs API
   */
  async textToSpeech(text: string): Promise<Buffer> {
    try {
      const url = `${this.baseUrl}/text-to-speech/${this.voiceId}`;

      const response = await axios.post(
        url,
        {
          text: text,
          model_id: 'eleven_monolingual_v1',
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            style: 0.0,
            use_speaker_boost: true,
          },
        },
        {
          headers: {
            'Accept': 'audio/mpeg',
            'Content-Type': 'application/json',
            'xi-api-key': this.apiKey,
          },
          responseType: 'arraybuffer',
        }
      );

      logger.info(`Text-to-speech conversion completed: ${text.substring(0, 50)}...`);
      return Buffer.from(response.data);
    } catch (error) {
      logger.error('Error converting text to speech:', error);
      if (axios.isAxiosError(error)) {
        throw new Error(`ElevenLabs API error: ${error.response?.status} - ${error.response?.statusText}`);
      }
      throw new Error('Failed to convert text to speech');
    }
  }

  /**
   * Get available voices
   */
  async getVoices(): Promise<any[]> {
    try {
      const response = await axios.get(`${this.baseUrl}/voices`, {
        headers: {
          'xi-api-key': this.apiKey,
        },
      });

      return response.data.voices || [];
    } catch (error) {
      logger.error('Error fetching voices:', error);
      throw new Error('Failed to fetch voices');
    }
  }
}

export const elevenLabsService = new ElevenLabsService();

