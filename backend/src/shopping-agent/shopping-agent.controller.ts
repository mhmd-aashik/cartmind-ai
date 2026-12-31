import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import {
  ShoppingAgentService,
  type AgentChatResponse,
} from './shopping-agent.service.js';

@Controller('agent')
export class ShoppingAgentController {
  constructor(private readonly shoppingAgentService: ShoppingAgentService) {}

  @Post('chat')
  chat(
    @Body() body: Record<string, unknown> | undefined,
  ): Promise<AgentChatResponse> {
    const { message, sessionId } = body ?? {};

    if (typeof message !== 'string' || !message.trim()) {
      throw new BadRequestException('message is required.');
    }

    if (message.length > 2000) {
      throw new BadRequestException(
        'message must be at most 2000 characters.',
      );
    }

    if (
      sessionId !== undefined &&
      (typeof sessionId !== 'string' || !sessionId.trim())
    ) {
      throw new BadRequestException('sessionId must be a valid UUID string.');
    }

    return this.shoppingAgentService.chat(message.trim(), sessionId);
  }
}
