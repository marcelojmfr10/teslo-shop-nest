import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { PrismaService } from '../prisma/prisma.service';
import { uniqueViolationMessage } from '../prisma/unique-violation';
import { Prisma } from '../generated/prisma/client';
import { PaginationDto } from '../common/dtos/pagination.dto';

import { validate as isUUID } from 'uuid';
import { User } from '../auth/entities/user.entity';

const imagesQuery = {
  select: { id: true, url: true },
  orderBy: { id: 'asc' },
} satisfies Prisma.Product$imagesArgs;

const normalizeSlug = (slug: string) =>
  slug.toLowerCase().replaceAll(' ', '_').replaceAll("'", '');

@Injectable()
export class ProductsService {
  private readonly logger = new Logger('ProductsService');

  constructor(private readonly prisma: PrismaService) {}

  async create(createProductDto: CreateProductDto, user: User) {
    // rest
    const { images = [], ...productDetails } = createProductDto;
    const slug = normalizeSlug(productDetails.slug || productDetails.title);

    try {
      const product = await this.prisma.product.create({
        data: {
          ...productDetails,
          slug,
          userId: user.id,
          images: { create: images.map((url) => ({ url })) },
        },
      });

      return { ...product, images, user };
    } catch (error) {
      this.handleDBExceptions(error, { ...productDetails, slug });
    }
  }

  async findAll(paginationDto: PaginationDto) {
    const {
      limit = 10,
      offset = 0,
      gender = '',
      minPrice,
      maxPrice,
      sizes,
      q: query,
    } = paginationDto;

    const sizesArray = sizes ? sizes.toUpperCase().split(',') : undefined;

    const where: Prisma.ProductWhereInput = {
      gender: gender || undefined,
      price: { gte: minPrice, lte: maxPrice },
      sizes: sizesArray ? { hasEvery: sizesArray } : undefined,
      title: query ? { contains: query, mode: 'insensitive' } : undefined,
    };

    const [products, totalProducts] = await Promise.all([
      this.prisma.product.findMany({
        take: limit,
        skip: offset,
        where,
        orderBy: { id: 'asc' },
        include: { images: imagesQuery, user: true },
      }),
      this.prisma.product.count({ where }),
    ]);

    return {
      count: totalProducts,
      pages: Math.ceil(totalProducts / limit),
      products: products.map(({ images, ...rest }) => ({
        ...rest,
        images: images.map((img) => img.url),
      })),
    };
  }

  async findOne(term: string) {
    const product = isUUID(term)
      ? await this.prisma.product.findUnique({
          where: { id: term },
          include: { images: imagesQuery, user: true },
        })
      : await this.findByTitleOrSlug(term);

    if (!product)
      throw new NotFoundException(`Product with term ${term} not found`);
    return product;
  }

  // SQL directo: `mode: 'insensitive'` usa ILIKE y trataría % y _ como comodines
  private async findByTitleOrSlug(term: string) {
    const [match] = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM products
      WHERE UPPER(title) = ${term.toUpperCase()} OR slug = ${term.toLowerCase()}
      LIMIT 1`;

    if (!match) return null;

    return this.prisma.product.findUnique({
      where: { id: match.id },
      include: { images: imagesQuery },
    });
  }

  async findOnePlain(term: string) {
    const { images, ...rest } = await this.findOne(term);

    return {
      ...rest,
      images: images.map((image) => image.url),
    };
  }

  async update(id: string, updateProductDto: UpdateProductDto, user: User) {
    const { images, ...toUpdate } = updateProductDto;

    const product = await this.prisma.product.findUnique({ where: { id } });

    if (!product)
      throw new NotFoundException(`Product with id ${id} not found`);

    const slug = normalizeSlug(toUpdate.slug ?? product.slug);

    try {
      // la escritura anidada es transaccional
      await this.prisma.product.update({
        where: { id },
        data: {
          ...toUpdate,
          slug,
          userId: user.id,
          images: images && {
            deleteMany: {},
            create: images.map((url) => ({ url })),
          },
        },
      });
    } catch (error) {
      this.handleDBExceptions(error, { ...toUpdate, slug });
    }

    return this.findOnePlain(id);
  }

  async remove(id: string) {
    const product = await this.findOne(id);
    await this.prisma.product.delete({ where: { id: product.id } });
  }

  private handleDBExceptions(error: unknown, data: object = {}): never {
    const message = uniqueViolationMessage(error, data);
    if (message) throw new BadRequestException(message);

    this.logger.error(error);
    throw new InternalServerErrorException(
      `Unexpected error, check server logs`,
    );
  }

  async deleteAllProducts() {
    try {
      return await this.prisma.product.deleteMany();
    } catch (error) {
      this.handleDBExceptions(error);
    }
  }
}
