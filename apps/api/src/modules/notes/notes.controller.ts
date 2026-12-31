import { BadRequestException, Body, Controller, Delete, Get, HttpCode, NotFoundException, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { Transform, Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Length, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import type { AuthUser } from '../auth/jwt.strategy';
import { FeatureGuard, RequiresFeature } from '../subscriptions/feature.guard';
import { SYMBOL_PATTERN, trimmed, upperTrimmed } from '../subscriptions/private-storage';
import { NotesService } from './notes.service';
import { SIGNED_IN } from '../auth/access-label.guard';

const SYMBOL_MESSAGE = { message: 'symbol must be 1 to 12 letters or digits' };
/** An empty symbol means "not about one company". */
const optionalSymbol = (input: { value: unknown }) => {
  const value = upperTrimmed(input);
  return value === '' ? null : value;
};
const given = (_: unknown, value: unknown) => value !== undefined;

class NotesQuery {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100_000) page: number = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize: number = 50;
  @IsOptional() @Transform(upperTrimmed) @IsString() @Matches(SYMBOL_PATTERN, SYMBOL_MESSAGE) symbol?: string;
  /** Words to look for in the title and the text. */
  @IsOptional() @Transform(trimmed) @IsString() @MaxLength(100) q?: string;
}

class CreateNoteBody {
  @Transform(trimmed) @IsString() @Length(1, 120) title!: string;
  @IsString() @MaxLength(10_000) body!: string;
  @IsOptional() @Transform(optionalSymbol) @IsString() @Matches(SYMBOL_PATTERN, SYMBOL_MESSAGE) symbol?: string | null;
}

class UpdateNoteBody {
  @ValidateIf(given) @Transform(trimmed) @IsString() @Length(1, 120) title?: string;
  @ValidateIf(given) @IsString() @MaxLength(10_000) body?: string;
  // null clears the symbol.
  @IsOptional() @Transform(optionalSymbol) @IsString() @Matches(SYMBOL_PATTERN, SYMBOL_MESSAGE) symbol?: string | null;
}

type AuthRequest = { user: AuthUser };

/** Ids are opaque. Anything that cannot be one of ours is simply not found. */
function noteId(id: string): string {
  if (!/^[A-Za-z0-9_-]{1,40}$/.test(id)) throw new NotFoundException('Note not found');
  return id;
}

/**
 * The signed-in customer's own notes. Reading needs only a session, so notes stay readable when a plan ends.
 * Writing and changing need the 'notes' feature. Reading, downloading and deleting do not. There is no route that reads another person's notes, for any role.
 */
@Controller('notes')
@UseGuards(JwtAuthGuard, RolesGuard, FeatureGuard)
@Roles(SIGNED_IN)
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  @Get()
  list(@Req() request: AuthRequest, @Query() query: NotesQuery) {
    return this.notes.list(request.user, query.page, query.pageSize, query.symbol, query.q);
  }

  /** All of the caller's own notes, for a download. Declared before ':id', so "export" is never read as a note id. */
  @Get('export')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  export(@Req() request: AuthRequest) {
    return this.notes.exportAll(request.user);
  }

  @Get(':id')
  read(@Req() request: AuthRequest, @Param('id') id: string) {
    return this.notes.read(request.user, noteId(id));
  }

  @Post()
  @RequiresFeature('notes')
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  create(@Req() request: AuthRequest, @Body() body: CreateNoteBody) {
    return this.notes.create(request.user, body);
  }

  @Patch(':id')
  @RequiresFeature('notes')
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  update(@Req() request: AuthRequest, @Param('id') id: string, @Body() body: UpdateNoteBody) {
    if (body.title === undefined && body.body === undefined && body.symbol === undefined) {
      throw new BadRequestException('Send a title, a body or a symbol to change');
    }
    return this.notes.update(request.user, noteId(id), body);
  }

  // No plan check: a person whose plan ended can still delete what they wrote.
  @Delete(':id')
  @HttpCode(204)
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  async remove(@Req() request: AuthRequest, @Param('id') id: string) {
    await this.notes.remove(request.user, noteId(id));
  }
}
