import { Injectable } from '@nestjs/common';
import { ProductsService } from '../products/products.service';
import { initialData } from './data/seed-data';
import { PrismaService } from '../prisma/prisma.service';
import { User } from '../auth/entities/user.entity';

import * as bcrypt from 'bcrypt';

@Injectable()
export class SeedService {
  constructor(
    private readonly productsService: ProductsService,
    private readonly prisma: PrismaService,
  ) {}

  async runSeed() {
    await this.deleteTables();
    const firstUser = await this.insertUsers();
    await this.insertNewProducts(firstUser);
    return 'SEED EXECUTED';
  }

  private async deleteTables() {
    await this.productsService.deleteAllProducts();

    await this.prisma.user.deleteMany();
  }

  private async insertUsers() {
    const users = initialData.users.map((user) => ({
      ...user,
      password: bcrypt.hashSync(user.password, 10),
    }));

    await this.prisma.user.createMany({ data: users });

    return this.prisma.user.findUniqueOrThrow({
      where: { email: users[0].email },
    });
  }

  private async insertNewProducts(user: User) {
    const products = initialData.products;
    const insertPromises: Promise<any>[] = [];

    // `type` viene en los datos pero no es columna del producto
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    products.forEach(({ type: _type, ...product }) => {
      insertPromises.push(this.productsService.create(product, user));
    });

    await Promise.all(insertPromises);

    return true;
  }
}
