import {
  BadRequestException,
  Body,
  Controller,
  Post,
  Res,
} from '@nestjs/common';
import { pipeUIMessageStreamToResponse } from 'ai';
import type { Response } from 'express';
import {
  ShoppingAgentService,
  type AgentChatResponse,
} from './shopping-agent.service.js';

const MAX_MESSAGE_LENGTH = 2000;
const STREAM_KEEP_ALIVE_MS = 15_000;

@Controller('agent')
export class ShoppingAgentController {
  constructor(private readonly shoppingAgentService: ShoppingAgentService) {}

  @Post('chat')
  chat(
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<AgentChatResponse> {
    const { message, sessionId } = this.parseChatBody(body);

    return this.shoppingAgentService.chat(message, sessionId);
  }

  @Post('chat/stream')
  async chatStream(
    @Body() body: Record<string, unknown> | undefined,
    @Res() res: Response,
  ): Promise<void> {
    const { message, sessionId } = this.parseChatBody(body);
    const abortController = new AbortController();
    const handleClose = () => {
      if (!res.writableFinished) {
        abortController.abort();
      }
    };

    res.on('close', handleClose);

    try {
      const { stream } = await this.shoppingAgentService.streamChat(
        message,
        sessionId,
        abortController.signal,
      );

      await pipeUIMessageStreamToResponse({
        response: res,
        stream,
        keepAliveMs: STREAM_KEEP_ALIVE_MS,
      });
    } finally {
      res.off('close', handleClose);
    }
  }

  private parseChatBody(body: Record<string, unknown> | undefined): {
    message: string;
    sessionId?: string;
  } {
    const message = body?.message;
    const sessionId = body?.sessionId;

    if (typeof message !== 'string' || !message.trim()) {
      throw new BadRequestException('message is required.');
    }

    if (message.length > MAX_MESSAGE_LENGTH) {
      throw new BadRequestException(
        `message must be at most ${MAX_MESSAGE_LENGTH} characters.`,
      );
    }

    if (sessionId !== undefined) {
      if (typeof sessionId !== 'string' || !sessionId.trim()) {
        throw new BadRequestException(
          'sessionId must be a valid UUID string.',
        );
      }
    }

    return {
      message: message.trim(),
      sessionId: typeof sessionId === 'string' ? sessionId : undefined,
    };
  }
}
