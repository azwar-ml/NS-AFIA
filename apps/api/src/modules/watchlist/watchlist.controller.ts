import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Param, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsString, Matches } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import { SYMBOL_PATTERN, upperTrimmed } from '../subscriptions/private-storage';
import { WatchlistService } from './watchlist.service';

class AddToWatchlistBody {
  @Transform(upperTrimmed)
  @IsString()
  @Matches(SYMBOL_PATTERN, { message: 'symbol must be 1 to 12 letters or digits' })
  symbol!: string;
}

type AuthRequest = { user: AuthUser };

/** The signed-in customer's own watchlist. There is no route that reads another person's list. */
@Controller('watchlist')
@UseGuards(JwtAuthGuard)
export class WatchlistController {
  constructor(private readonly watchlist: WatchlistService) {}

  @Get()
  list(@Req() request: AuthRequest) {
    return this.watchlist.list(request.user);
  }

  @Post()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  add(@Req() request: AuthRequest, @Body() body: AddToWatchlistBody) {
    return this.watchlist.add(request.user, body.symbol);
  }

  @Delete(':symbol')
  @HttpCode(204)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async remove(@Req() request: AuthRequest, @Param('symbol') symbol: string) {
    const wanted = symbol.trim().toUpperCase();
    if (!SYMBOL_PATTERN.test(wanted)) throw new BadRequestException('symbol must be 1 to 12 letters or digits');
    await this.watchlist.remove(request.user, wanted);
  }
}
