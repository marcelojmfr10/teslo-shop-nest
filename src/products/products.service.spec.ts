import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  InternalServerErrorException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { User } from '../auth/entities/user.entity';
import { PaginationDto } from '../common/dtos/pagination.dto';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '../generated/prisma/client';

const productId = '0caf4236-0763-4c91-9578-3d2acfbf4bcc';
const user = { id: '1', email: 'test@google.com' } as User;

const uniqueError = (field: string) =>
  new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
    code: 'P2002',
    clientVersion: '7.5.0',
    meta: {
      driverAdapterError: { cause: { constraint: { fields: [field] } } },
    },
  });

describe('ProductsService', () => {
  let service: ProductsService;
  let mockPrisma: {
    product: {
      create: jest.Mock;
      findMany: jest.Mock;
      count: jest.Mock;
      findUnique: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
      deleteMany: jest.Mock;
    };
    $queryRaw: jest.Mock;
  };

  beforeEach(async () => {
    mockPrisma = {
      product: {
        create: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
        findUnique: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      $queryRaw: jest.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<ProductsService>(ProductsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should create a product with normalized slug and images', async () => {
    const dto = {
      title: "Men's Test Product",
      price: 100,
      images: ['img1.jpg'],
    } as CreateProductDto;

    mockPrisma.product.create.mockResolvedValue({ id: '1' });

    const result = await service.create(dto, user);

    expect(result).toEqual({ id: '1', images: ['img1.jpg'], user });
    expect(mockPrisma.product.create).toHaveBeenCalledWith({
      data: {
        title: "Men's Test Product",
        price: 100,
        slug: 'mens_test_product',
        userId: '1',
        images: { create: [{ url: 'img1.jpg' }] },
      },
    });
  });

  it('should throw a BadRequestException if the title already exists', async () => {
    mockPrisma.product.create.mockRejectedValue(uniqueError('title'));

    const promise = service.create(
      { title: 'repeated' } as CreateProductDto,
      user,
    );

    await expect(promise).rejects.toThrow(BadRequestException);
    await expect(promise).rejects.toThrow(
      'Key (title)=(repeated) already exists.',
    );
  });

  it('should throw an InternalServerErrorException on unknown errors', async () => {
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    mockPrisma.product.create.mockRejectedValue(new Error('boom'));

    await expect(
      service.create({ title: 'x' } as CreateProductDto, user),
    ).rejects.toThrow(InternalServerErrorException);
  });

  it('should find all products applying filters', async () => {
    const products = [
      { id: '1', images: [{ id: 1, url: 'image1.jpg' }] },
      { id: '2', images: [{ id: 2, url: 'image2.jpg' }] },
    ];
    mockPrisma.product.findMany.mockResolvedValue(products);
    mockPrisma.product.count.mockResolvedValue(2);

    const result = await service.findAll({
      gender: 'men',
      minPrice: 10,
      sizes: 's,m',
      q: 'shirt',
    } as PaginationDto);

    expect(result).toEqual({
      count: 2,
      pages: 1,
      products: [
        { id: '1', images: ['image1.jpg'] },
        { id: '2', images: ['image2.jpg'] },
      ],
    });

    const where = {
      gender: 'men',
      price: { gte: 10, lte: undefined },
      sizes: { hasEvery: ['S', 'M'] },
      title: { contains: 'shirt', mode: 'insensitive' },
    };
    expect(mockPrisma.product.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 10, skip: 0, where }),
    );
    expect(mockPrisma.product.count).toHaveBeenCalledWith({ where });
  });

  it('should find a product by valid ID', async () => {
    const product = { id: productId, title: 'test product' };
    mockPrisma.product.findUnique.mockResolvedValue(product);

    await expect(service.findOne(productId)).resolves.toEqual(product);
    expect(mockPrisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('should find a product by title or slug', async () => {
    const product = { id: productId, slug: 'product_1' };
    mockPrisma.$queryRaw.mockResolvedValue([{ id: productId }]);
    mockPrisma.product.findUnique.mockResolvedValue(product);

    await expect(service.findOne('Product 1')).resolves.toEqual(product);
    expect(mockPrisma.$queryRaw).toHaveBeenCalledWith(
      expect.anything(),
      'PRODUCT 1',
      'product 1',
    );
  });

  it('should throw NotFoundException if the term does not exist', async () => {
    mockPrisma.$queryRaw.mockResolvedValue([]);

    await expect(service.findOne('nope')).rejects.toThrow(
      new NotFoundException('Product with term nope not found'),
    );
  });

  it('should throw NotFoundException when updating a missing product', async () => {
    mockPrisma.product.findUnique.mockResolvedValue(null);

    await expect(
      service.update(productId, {} as UpdateProductDto, user),
    ).rejects.toThrow(
      new NotFoundException(`Product with id ${productId} not found`),
    );
    expect(mockPrisma.product.update).not.toHaveBeenCalled();
  });

  it('should keep the images if none are sent on update', async () => {
    mockPrisma.product.findUnique.mockResolvedValue({
      id: productId,
      slug: 'old_slug',
      images: [{ id: 1, url: 'image1.jpg' }],
    });

    const result = await service.update(
      productId,
      { price: 5 } as UpdateProductDto,
      user,
    );

    expect(mockPrisma.product.update).toHaveBeenCalledWith({
      where: { id: productId },
      data: { price: 5, slug: 'old_slug', userId: '1', images: undefined },
    });
    expect(result.images).toEqual(['image1.jpg']);
  });

  it('should replace the images on update', async () => {
    mockPrisma.product.findUnique.mockResolvedValue({
      id: productId,
      slug: 'old_slug',
      images: [],
    });

    await service.update(
      productId,
      { slug: "New Slug's", images: ['new.jpg'] } as UpdateProductDto,
      user,
    );

    expect(mockPrisma.product.update).toHaveBeenCalledWith({
      where: { id: productId },
      data: {
        slug: 'new_slugs',
        userId: '1',
        images: { deleteMany: {}, create: [{ url: 'new.jpg' }] },
      },
    });
  });

  it('should remove a product', async () => {
    mockPrisma.product.findUnique.mockResolvedValue({ id: productId });

    await service.remove(productId);

    expect(mockPrisma.product.delete).toHaveBeenCalledWith({
      where: { id: productId },
    });
  });

  it('should delete all products', async () => {
    mockPrisma.product.deleteMany.mockResolvedValue({ count: 2 });

    await expect(service.deleteAllProducts()).resolves.toEqual({ count: 2 });
  });
});
