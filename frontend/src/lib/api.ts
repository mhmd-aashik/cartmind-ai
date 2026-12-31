import { API_URL, type CartData } from '@/lib/types';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    let message = `Request failed with status ${response.status}.`;

    try {
      const body = (await response.json()) as { message?: unknown };
      if (typeof body.message === 'string' && body.message.trim()) {
        message = body.message;
      }
    } catch {
      // Keep the status-based fallback message.
    }

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function createCart(sessionId: string): Promise<CartData> {
  return request<CartData>('/cart', {
    method: 'POST',
    body: JSON.stringify({ sessionId }),
  });
}

export function getCart(cartId: string): Promise<CartData> {
  return request<CartData>(`/cart/${cartId}`);
}

export function updateCartItem(
  cartId: string,
  productId: string,
  quantity: number,
): Promise<CartData> {
  return request<CartData>(`/cart/${cartId}/items/${productId}`, {
    method: 'PATCH',
    body: JSON.stringify({ quantity }),
  });
}

export function removeCartItem(
  cartId: string,
  productId: string,
): Promise<CartData> {
  return request<CartData>(`/cart/${cartId}/items/${productId}`, {
    method: 'DELETE',
  });
}

export function clearCart(cartId: string): Promise<CartData> {
  return request<CartData>(`/cart/${cartId}/items`, {
    method: 'DELETE',
  });
}
