import { ProductImage } from './product-image.entity';
import { User } from '../../auth/entities/user.entity';
import { ApiProperty } from '@nestjs/swagger';

export class Product {
  @ApiProperty({
    example: '9df17228-e939-4813-a3c2-8079d7551215',
    description: 'Product id',
    uniqueItems: true,
  })
  id: string;

  @ApiProperty({
    example: 'T-Shirt Teslo',
    description: 'Product title',
    uniqueItems: true,
  })
  title: string;

  @ApiProperty({
    example: 0,
    description: 'Product price',
  })
  price: number;

  @ApiProperty({
    example: 'Texto de prueba',
    description: 'Product description',
    default: null,
  })
  description: string;

  @ApiProperty({
    example: 't_shirt_teslo',
    description: 'Product SLUG - for SEO',
    uniqueItems: true,
  })
  slug: string;

  @ApiProperty({
    example: 10,
    description: 'Product stock',
    default: 0,
  })
  stock: number;

  @ApiProperty({
    example: ['XS', 'S', 'M', 'L', 'XL', 'XXL'],
    description: 'Product sizes',
    isArray: true,
  })
  sizes: string[];

  @ApiProperty({
    example: 'women',
    description: 'Product gender',
  })
  gender: string;

  @ApiProperty()
  tags: string[];

  @ApiProperty()
  images?: ProductImage[];

  user: User;
}
