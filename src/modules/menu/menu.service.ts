import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class MenuService {
  constructor(private readonly prisma: PrismaService) {}

  async getPublicMenu(restaurantId: string) {
    const categories = await this.prisma.menuCategory.findMany({
      where: {
        restaurantId,
      },
      orderBy: {
        sortOrder: 'asc',
      },
      include: {
        items: {
          where: { isActive: true },
          include: {
            variants: true,
            addons: {
              include: {
                addon: true,
              },
            },
          },
        },
      },
    });

    return { categories };
  }

  async createCategory(
    restaurantId: string,
    data: { name: string; sortOrder?: number },
  ) {
    return this.prisma.menuCategory.create({
      data: {
        restaurantId,
        name: data.name,
        sortOrder: data.sortOrder,
      },
    });
  }

  async createMenuItem(
    restaurantId: string,
    data: {
      categoryId: string;
      name: string;
      description?: string;
    },
  ) {
    const category = await this.prisma.menuCategory.findFirst({
      where: {
        id: data.categoryId,
        restaurantId,
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found for this restaurant');
    }

    return this.prisma.menuItem.create({
      data: {
        restaurantId,
        categoryId: data.categoryId,
        name: data.name,
        description: data.description,
      },
    });
  }
}
