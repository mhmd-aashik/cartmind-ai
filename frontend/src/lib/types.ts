import type { UIMessage } from 'ai';

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  price: string;
  quantity: number;
  stock: number;
  unit: string;
  lineTotal: string;
  imageUrl?: string | null;
}

export interface CartData {
  id: string;
  sessionId: string;
  items: CartItem[];
  total: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartStreamPayload {
  cartId: string;
  sessionId: string;
  cart: CartData;
}

export type AgentUIMessage = UIMessage<unknown, { cart: CartStreamPayload }>;

export interface MealIdea {
  id: string;
  title: string;
  description: string;
  prompt: string;
  image: string;
}

export const API_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
