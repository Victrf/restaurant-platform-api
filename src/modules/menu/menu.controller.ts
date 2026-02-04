import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { MenuService } from './menu.service';
import { AuthGuard } from '../../auth/auth.guard';
import { CreateMenuCategoryDto } from './dto/create-menu-category.dto';
import { CreateMenuItemDto } from './dto/create-menu-item.dto';

@Controller()
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get('public/restaurants/:restaurantId/menu')
  async getPublicMenu(@Param('restaurantId') restaurantId: string) {
    return this.menuService.getPublicMenu(restaurantId);
  }

  @UseGuards(AuthGuard)
  @Post('restaurants/:restaurantId/menu/categories')
  async createCategory(
    @Param('restaurantId') restaurantId: string,
    @Body() body: CreateMenuCategoryDto,
  ) {
    return this.menuService.createCategory(restaurantId, body);
  }

  @UseGuards(AuthGuard)
  @Post('restaurants/:restaurantId/menu/items')
  async createMenuItem(
    @Param('restaurantId') restaurantId: string,
    @Body() body: CreateMenuItemDto,
  ) {
    return this.menuService.createMenuItem(restaurantId, body);
  }
}
