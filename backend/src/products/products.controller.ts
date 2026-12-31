import {
  BadRequestException,
  Controller,
  Get,
  Query,
} from '@nestjs/common';
import {
  ProductsService,
  type CatalogProduct,
  type ProductSearchResult,
} from './products.service.js';

const DEFAULT_LIMIT = 5;
const MAX_LIMIT = 50;
const MAX_QUERY_LENGTH = 200;

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  findAll(): Promise<CatalogProduct[]> {
    return this.productsService.findAll();
  }

  @Get('search')
  search(
    @Query('q') query: unknown,
    @Query('limit') limit: unknown,
  ): Promise<ProductSearchResult[]> {
    const searchQuery = typeof query === 'string' ? query.trim() : '';

    if (!searchQuery) {
      throw new BadRequestException('Query parameter "q" is required.');
    }

    if (searchQuery.length > MAX_QUERY_LENGTH) {
      throw new BadRequestException(
        `Query parameter "q" must be at most ${MAX_QUERY_LENGTH} characters.`,
      );
    }

    let parsedLimit = DEFAULT_LIMIT;

    if (limit !== undefined) {
      if (typeof limit !== 'string' || !/^\d+$/.test(limit)) {
        throw new BadRequestException('Limit must be a positive integer.');
      }

      parsedLimit = Number(limit);

      if (parsedLimit < 1 || parsedLimit > MAX_LIMIT) {
        throw new BadRequestException(
          `Limit must be between 1 and ${MAX_LIMIT}.`,
        );
      }
    }

    return this.productsService.searchProducts(searchQuery, parsedLimit);
  }
}
